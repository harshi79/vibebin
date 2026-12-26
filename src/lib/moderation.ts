import { and, desc, eq, sql } from 'drizzle-orm';
import type { DB } from './db';
import { pastes, pasteReports, users } from './db/schema';

export const REPORT_REASONS = ['spam', 'abuse', 'illegal', 'malware', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export function isReportReason(v: unknown): v is ReportReason {
  return typeof v === 'string' && (REPORT_REASONS as readonly string[]).includes(v);
}

/** Records one report per member per paste. Returns false when already reported. */
export async function reportPaste(db: DB, pasteId: string, reporterId: string, reason: ReportReason): Promise<boolean> {
  const inserted = await db
    .insert(pasteReports)
    .values({ pasteId, reporterId, reason, createdAt: new Date() })
    .onConflictDoNothing()
    .returning({ pasteId: pasteReports.pasteId });
  return inserted.length > 0;
}

export type ModerationRow = {
  id: string;
  title: string;
  visibility: string;
  locked: boolean;
  createdAt: Date;
  views: number;
  author: string | null;
  reports: number;
  reasons: string;
  preview: string;
};

const MAX_QUERY = 100;

function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Admin moderation queue. `reported` limits to pastes with open reports (most-reported first);
 * otherwise every paste newest first. `q` matches id, title, or author username.
 */
export async function listModerationQueue(
  db: DB,
  opts: { q?: string; reported?: boolean; limit?: number } = {},
): Promise<ModerationRow[]> {
  const q = (opts.q ?? '').trim().slice(0, MAX_QUERY).toLowerCase();
  const pattern = `%${escapeLike(q)}%`;
  const reportCount = sql<number>`count(${pasteReports.reporterId})`;
  const filters = [
    q
      ? sql`(lower(${pastes.title}) LIKE ${pattern} ESCAPE '\\' OR lower(${pastes.id}) LIKE ${pattern} ESCAPE '\\' OR lower(${users.username}) LIKE ${pattern} ESCAPE '\\')`
      : undefined,
  ].filter(Boolean);

  const base = db
    .select({
      id: pastes.id,
      title: pastes.title,
      visibility: pastes.visibility,
      passwordHash: pastes.passwordHash,
      createdAt: pastes.createdAt,
      views: pastes.views,
      author: users.username,
      reports: reportCount,
      reasons: sql<string>`coalesce(group_concat(distinct ${pasteReports.reason}), '')`,
      preview: sql<string>`substr(${pastes.content}, 1, 160)`,
    })
    .from(pastes)
    .leftJoin(users, eq(users.id, pastes.userId))
    .leftJoin(pasteReports, eq(pasteReports.pasteId, pastes.id))
    .where(filters.length ? and(...filters) : undefined)
    .groupBy(pastes.id);

  const rows = await (opts.reported
    ? base.having(sql`${reportCount} > 0`).orderBy(desc(reportCount), desc(pastes.createdAt))
    : base.orderBy(desc(pastes.createdAt))
  ).limit(Math.min(opts.limit ?? 100, 200));

  return rows.map(({ passwordHash, ...r }) => ({
    ...r,
    locked: !!passwordHash,
    reports: Number(r.reports),
    // Protected pastes keep their content private even from the queue.
    preview: passwordHash ? '' : r.preview,
  }));
}

export async function countOpenReports(db: DB): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(distinct ${pasteReports.pasteId})` }).from(pasteReports);
  return Number(row?.n ?? 0);
}

export async function setPasteVisibility(db: DB, id: string, visibility: 'public' | 'unlisted'): Promise<boolean> {
  const updated = await db.update(pastes).set({ visibility }).where(eq(pastes.id, id)).returning({ id: pastes.id });
  return updated.length > 0;
}

export async function dismissReports(db: DB, id: string): Promise<void> {
  await db.delete(pasteReports).where(eq(pasteReports.pasteId, id));
}

export async function adminDeletePaste(db: DB, id: string): Promise<boolean> {
  const deleted = await db.delete(pastes).where(eq(pastes.id, id)).returning({ id: pastes.id });
  return deleted.length > 0;
}
