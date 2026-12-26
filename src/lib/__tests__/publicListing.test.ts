import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import * as schema from '@/lib/db/schema';
import { pastes } from '@/lib/db/schema';
import { publicListingFilter } from '@/lib/pastes';
import type { DB } from '@/lib/db';

let db: DB;
const NOW = Date.now();

beforeAll(async () => {
  const client = createClient({ url: 'file::memory:' });
  db = drizzle(client, { schema });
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
});

describe('publicListingFilter', () => {
  it('only lists public, unlocked, unexpired pastes', async () => {
    const rows = await db.select({ id: pastes.id }).from(pastes).where(publicListingFilter(NOW));
    expect(rows.map((r) => r.id).sort()).toEqual(['future', 'open']);
  });
});
