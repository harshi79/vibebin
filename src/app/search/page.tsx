import type { Metadata } from 'next';
import Link from 'next/link';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { pastes, users } from '@/lib/db/schema';
import SearchPasteCard from '@/components/SearchPasteCard';
import Reveal from '@/components/Reveal';
import { LANGUAGES } from '@/lib/languages';
import type { PasteCardData } from '@/components/PasteCard';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search public pastes by title, content, language, or author.',
};
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 24;

type Props = { searchParams: Promise<{ q?: string; lang?: string; page?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q: rawQuery = '', lang: rawLang = '', page: rawPage = '' } = await searchParams;
  const query = rawQuery.trim().slice(0, 120);
  const lang = LANGUAGES.some((l) => l.id === rawLang) ? rawLang : '';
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

  const where = and(
    visibility,
    hasQuery ? matching : undefined,
    lang ? eq(pastes.language, lang) : undefined,
  );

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

  // Language pills only for languages that actually exist in public pastes.
  const langCounts = await db
    .select({ language: pastes.language, n: sql<number>`count(*)` })
    .from(pastes)
    .where(visibility)
    .groupBy(pastes.language);
  const availableLangs = new Map(langCounts.map((r) => [r.language, Number(r.n)]));

  const pageLink = (p: number) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (lang) params.set('lang', lang);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `/search?${qs}` : '/search';
  };
  const langLink = (id: string) => {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (id) params.set('lang', id);
    const qs = params.toString();
    return qs ? `/search?${qs}` : '/search';
  };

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
          {lang && <input type="hidden" name="lang" value={lang} />}
          <button type="submit" className="btn-primary shrink-0">
            Search
          </button>
        </form>
      </Reveal>

      {availableLangs.size > 0 && (
        <Reveal delay={140}>
          <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by language">
            <Link
              href={langLink('')}
              className={`pill transition-colors ${!lang ? '!border-brand-400/70 !bg-brand-500/15 !text-brand-200' : 'hover:!border-[#3d454e] hover:text-white'}`}
            >
              All
            </Link>
            {LANGUAGES.filter((l) => availableLangs.has(l.id)).map((l) => (
              <Link
                key={l.id}
                href={langLink(l.id)}
                className={`pill transition-colors ${lang === l.id ? '!border-brand-400/70 !bg-brand-500/15 !text-brand-200' : 'hover:!border-[#3d454e] hover:text-white'}`}
              >
                {l.label}
                <span className="ml-1.5 text-[10px] text-zinc-500">{availableLangs.get(l.id)}</span>
              </Link>
            ))}
          </div>
        </Reveal>
      )}

      {(hasQuery || lang) && (
        <p className="mt-4 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">
          {total.toLocaleString()} result{total === 1 ? '' : 's'}
          {hasQuery && (
            <>
              {' '}for “{query}”
            </>
          )}
          {lang && <> in {LANGUAGES.find((l) => l.id === lang)?.label}</>}
        </p>
      )}

      {cards.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-[color:var(--vb-line)] p-10 text-center">
          <p className="text-sm text-zinc-500">
            {hasQuery || lang ? 'Nothing matched that search.' : 'No public pastes yet.'}
          </p>
          {(hasQuery || lang) && (
            <Link href="/search" className="btn-ghost mt-4 inline-block">
              Clear filters
            </Link>
          )}
          {!hasQuery && !lang && (
            <Link href="/paste" className="btn-ghost mt-4 inline-block">
              Create the first one
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((p, i) => (
            <Reveal key={p.id} delay={Math.min(i * 60, 480)}>
              <SearchPasteCard paste={p} query={query} />
            </Reveal>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
          {page > 1 && (
            <Link href={pageLink(page - 1)} className="btn-ghost !px-3 !py-2 text-sm">
              ← Prev
            </Link>
          )}
          <span className="font-mono text-xs text-zinc-500">
            Page {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageLink(page + 1)} className="btn-ghost !px-3 !py-2 text-sm">
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
