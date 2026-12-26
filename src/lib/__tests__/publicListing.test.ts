import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import * as schema from '@/lib/db/schema';
import { pastes } from '@/lib/db/schema';
import { publicListingFilter } from '@/lib/pastes';
import { findRelatedPastes } from '@/lib/relatedPastes';
import type { DB } from '@/lib/db';

let db: DB;
const NOW = Date.now();

beforeAll(async () => {
  const client = createClient({ url: 'file::memory:' });
  db = drizzle(client, { schema });
  await db.run(sql`CREATE TABLE users (id TEXT PRIMARY KEY, username TEXT NOT NULL)`);
  await db.run(sql`
    CREATE TABLE pastes (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL DEFAULT 'Untitled',
      title_color TEXT,
      format TEXT NOT NULL DEFAULT 'plain',
      content TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'plaintext',
      visibility TEXT NOT NULL DEFAULT 'public',
      password_hash TEXT,
      expires_at INTEGER,
      pinned INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      likes_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )
  `);
  const rows: Array<[string, string, string | null, number | null]> = [
    ['open', 'public', null, null],
    ['future', 'public', null, NOW + 60_000],
    ['unlisted', 'unlisted', null, null],
    ['locked', 'public', 'hash', null],
    ['expired', 'public', null, NOW - 60_000],
  ];
  for (const [id, visibility, hash, expires] of rows) {
    await db.run(sql`INSERT INTO pastes (id, content, visibility, password_hash, expires_at, created_at)
      VALUES (${id}, 'x', ${visibility}, ${hash}, ${expires}, ${NOW})`);
  }
  const code = 'function fetchUser(userId) { return loadProfile(userId) }';
  const related: Array<[string, string, string, string | null]> = [
    ['twin', 'public', code, null],
    ['twin-secret', 'unlisted', code, null],
    ['twin-locked', 'public', code, 'hash'],
    ['stranger', 'public', 'SELECT name FROM planets', null],
    ['other-lang', 'public', code, null],
  ];
  for (const [id, visibility, content, hash] of related) {
    const language = id === 'other-lang' ? 'python' : 'javascript';
    await db.run(sql`INSERT INTO pastes (id, content, language, visibility, password_hash, created_at)
      VALUES (${id}, ${content}, ${language}, ${visibility}, ${hash}, ${NOW})`);
  }
});

describe('findRelatedPastes', () => {
  it('returns public pastes sharing identifiers, never private ones or itself', async () => {
    const out = await findRelatedPastes(db, {
      id: 'me',
      title: 'auth helpers',
      language: 'javascript',
      content: 'const fetchUser = (userId) => loadProfile(userId);',
    });
    expect(out.map((r) => r.id)).toEqual(['twin']);
    expect(out[0].shared.sort()).toEqual(['fetchUser', 'loadProfile', 'userId']);
  });

  it('returns nothing for content without distinctive identifiers', async () => {
    expect(await findRelatedPastes(db, { id: 'me', title: '', language: 'javascript', content: 'a b c' })).toEqual([]);
  });
});

describe('publicListingFilter', () => {
  it('only lists public, unlocked, unexpired pastes', async () => {
    const rows = await db.select({ id: pastes.id }).from(pastes).where(publicListingFilter(NOW));
    const ids = rows.map((r) => r.id).filter((id) => ['open', 'future', 'unlisted', 'locked', 'expired'].includes(id));
    expect(ids.sort()).toEqual(['future', 'open']);
  });
});
