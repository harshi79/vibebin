import { and, desc, eq, ne, sql } from 'drizzle-orm';
import type { DB } from './db';
import { pastes, users } from './db/schema';
import { publicListingFilter } from './pastes';
import { identifierSet, sharedTerms } from './codeAnalysis';

export type RelatedPaste = {
  id: string;
  title: string;
  language: string;
  views: number;
  username: string | null;
  shared: string[];
  score: number;
};

const CANDIDATES = 120;
const SAMPLE_CHARS = 6000;
const MIN_SHARED = 2;

/**
 * "More like this": ranks recent public pastes by overlap of distinctive
 * identifiers with the current paste. Candidates only ever come from the
 * public listing filter, so unlisted/protected/expired pastes never surface.
 */
export async function findRelatedPastes(
  db: DB,
  paste: { id: string; language: string; content: string; title: string },
  limit = 4,
): Promise<RelatedPaste[]> {
  const mine = identifierSet(`${paste.title}\n${paste.content.slice(0, SAMPLE_CHARS * 2)}`);
  if (mine.size < MIN_SHARED) return [];

  const sameLanguage = paste.language !== 'plaintext';
  const rows = await db
    .select({
      id: pastes.id,
      title: pastes.title,
      language: pastes.language,
      views: pastes.views,
      sample: sql<string>`substr(${pastes.content}, 1, ${SAMPLE_CHARS})`,
      username: users.username,
    })
    .from(pastes)
    .leftJoin(users, eq(pastes.userId, users.id))
    .where(and(publicListingFilter(), ne(pastes.id, paste.id), sameLanguage ? eq(pastes.language, paste.language) : undefined))
    .orderBy(desc(pastes.createdAt))
    .limit(CANDIDATES);

  return rows
    .map((r) => {
      const { score, shared } = sharedTerms(mine, identifierSet(`${r.title}\n${r.sample ?? ''}`));
      return {
        id: r.id,
        title: r.title,
        language: r.language,
        views: r.views,
        username: r.username,
        shared,
        score: score + Math.log10(r.views + 1) * 0.002,
      };
    })
    .filter((r) => r.shared.length >= MIN_SHARED)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => ({ ...r, shared: r.shared.slice(0, 4) }));
}
