import type { Metadata } from 'next';
import Link from 'next/link';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { pastes, users } from '@/lib/db/schema';
import PasteCard from '@/components/PasteCard';
import Reveal from '@/components/Reveal';
import type { PasteCardData } from '@/components/PasteCard';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search public pastes by title, content, language, or author.',
};
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 24;

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q: rawQuery = '', page: rawPage = '' } = await searchParams;
  const query = rawQuery.trim().slice(0, 120);
  const page = Math.max(1, Math.min(100, parseInt(rawPage, 10) || 1));
  const offset = (page - 1) * PAGE_SIZE;

  const db = await getDb();
  const hasQuery = query.length > 0;

  // Public, never password-protected, not expired (purge is lazy, so
  // expiration must also be filtered here at read time).
  const visibility = and(
    eq(pastes.visibility, 'public'),
    isNull(pastes.passwordHash),
    or(isNull(pastes.expiresAt), sql`${pastes.expiresAt} > ${Date.now()}`),
  );

  // Escape LIKE wildcards so user input is matched literally.
  const pattern = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
  const matching = hasQuery
    ? or(
        sql`lower(${pastes.title}) like lower(${pattern}) escape '\\'`,
        sql`lower(${pastes.content}) like lower(${pattern}) escape '\\'`,
      )
    : undefined;

  const where = hasQuery ? and(visibility, matching) : visibility;

  const [countRows, rows] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(pastes).where(where),
    db
      .select({
        id: pastes.id,
        title: pastes.title,
        titleColor: pastes.titleColor,
        language: pastes.language,
        views: pastes.views,
        likesCount: pastes.likesCount,
        createdAt: pastes.createdAt,
        pinned: pastes.pinned,
        expiresAt: pastes.expiresAt,
        username: users.username,
      })
      .from(pastes)
      .leftJoin(users, eq(pastes.userId, users.id))
      .where(where)
      .orderBy(desc(pastes.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
  ]);

  const total = Number(countRows[0]?.n ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const cards: PasteCardData[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    titleColor: r.titleColor,
    language: r.language,
    views: r.views,
    likesCount: r.likesCount,
    createdAt: r.createdAt,
    pinned: r.pinned,
    expiresAt: r.expiresAt,
    author: r.username ? { username: r.username, displayName: null, avatarUrl: null } : null,
  }));

  return (
    <div className="pt-4 sm:pt-6">
      <Reveal>
        <p className="eyebrow">Explore</p>
        <h1 className="mt-3 text-3xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-5xl">
          Search pastes
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
          Every public paste on VibeBin, searchable by title and content. Unlisted and
          password-protected pastes never appear here.
        </p>
      </Reveal>

      <Reveal delay={80}>
        <form action="/search" method="GET" className="mt-6 flex gap-2">
          <input
            className="input"
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search by title or content…"
            maxLength={120}
            aria-label="Search public pastes"
          />
          <button type="submit" className="btn-primary shrink-0">
            Search
          </button>
        </form>
      </Reveal>

      {hasQuery && (
        <p className="mt-4 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">
          {total.toLocaleString()} result{total === 1 ? '' : 's'} for “{query}”
        </p>
      )}

      {cards.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-[color:var(--vb-line)] p-10 text-center">
          <p className="text-sm text-zinc-500">
            {hasQuery ? 'Nothing matched that search.' : 'No public pastes yet.'}
          </p>
          <Link href="/paste" className="btn-ghost mt-4 inline-block">
            Create the first one
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((p, i) => (
            <Reveal key={p.id} delay={Math.min(i * 60, 480)}>
              <PasteCard paste={p} />
            </Reveal>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
          {page > 1 && (
            <Link
              href={`/search?q=${encodeURIComponent(query)}&page=${page - 1}`}
              className="btn-ghost !px-3 !py-2 text-sm"
            >
              ← Prev
            </Link>
          )}
          <span className="font-mono text-xs text-zinc-500">
            Page {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/search?q=${encodeURIComponent(query)}&page=${page + 1}`}
              className="btn-ghost !px-3 !py-2 text-sm"
            >
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
