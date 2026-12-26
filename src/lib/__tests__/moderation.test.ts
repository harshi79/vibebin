/**
 * Paste moderation + privacy boundaries: member reports, admin-only
 * moderation actions, unlisted pastes leaving every public listing, and
 * the raw/delete access rules that moderation must not weaken.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { NextRequest } from 'next/server';

const tmpDir = mkdtempSync(join(tmpdir(), 'vibebin-moderation-test-'));
process.chdir(tmpDir);
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.VERCEL;
process.env.AUTH_SECRET = 'unit-test-secret-0123456789-abcdef0123456789';

const { cookieJar } = vi.hoisted(() => ({ cookieJar: new Map<string, string>() }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

import { getDb } from '@/lib/db';
import { pastes, pasteReports, users, type User } from '@/lib/db/schema';
import { createAdminSession, createSession, hashPassword } from '@/lib/auth';
import { publicListingFilter } from '@/lib/pastes';
import { POST as reportPOST } from '@/app/api/pastes/[id]/report/route';
import { GET as adminListGET } from '@/app/api/admin/pastes/route';
import { PATCH as adminPATCH, DELETE as adminDELETE } from '@/app/api/admin/pastes/[id]/route';
import { DELETE as ownerDELETE } from '@/app/api/pastes/[id]/route';
import { GET as rawGET } from '@/app/p/[id]/raw/route';
import { middleware } from '../../../middleware';

let alice: User;
let bob: User;
let seq = 0;

async function makeUser(name: string) {
  const db = await getDb();
  const [u] = await db
    .insert(users)
    .values({ id: randomUUID(), username: name, passwordHash: await hashPassword('pass-123'), createdAt: new Date() })
    .returning();
  return u;
}

async function makePaste(ownerId: string | null, overrides: Partial<typeof pastes.$inferInsert> = {}) {
  const db = await getDb();
  seq += 1;
  const [p] = await db
    .insert(pastes)
    .values({
      id: `mod-${seq}`,
      userId: ownerId,
      title: `Moderation ${seq}`,
      content: `secret body ${seq}`,
      createdAt: new Date(),
      ...overrides,
    })
    .returning();
  return p;
}

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

function json(url: string, method: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function as(user: User | 'admin' | null) {
  cookieJar.clear();
  if (user === 'admin') await createAdminSession();
  else if (user) await createSession(user);
}

const report = (id: string, reason: unknown = 'spam') =>
  reportPOST(json(`/api/pastes/${id}/report`, 'POST', { reason }), ctx(id));

async function listed(id: string) {
  const db = await getDb();
  const rows = await db.select({ id: pastes.id }).from(pastes).where(publicListingFilter());
  return rows.some((r) => r.id === id);
}

beforeAll(async () => {
  await getDb();
  alice = await makeUser(`alice${randomUUID().slice(0, 6)}`);
  bob = await makeUser(`bob${randomUUID().slice(0, 6)}`);
});

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

beforeEach(() => cookieJar.clear());

describe('member reports', () => {
  it('guests must sign in to report', async () => {
    const p = await makePaste(alice.id);
    expect((await report(p.id)).status).toBe(401);
  });

  it('rejects unknown reasons and self-reports', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    expect((await report(p.id, 'because')).status).toBe(400);
    await as(alice);
    expect((await report(p.id)).status).toBe(400);
  });

  it('404s for missing or expired pastes', async () => {
    await as(bob);
    expect((await report('nope')).status).toBe(404);
    const expired = await makePaste(alice.id, { expiresAt: new Date(Date.now() - 1000) });
    expect((await report(expired.id)).status).toBe(404);
  });

  it('records one report per member, even when repeated', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    expect((await report(p.id, 'spam')).status).toBe(200);
    expect((await report(p.id, 'abuse')).status).toBe(200);
    const db = await getDb();
    const rows = await db.select().from(pasteReports).where(eq(pasteReports.pasteId, p.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].reason).toBe('spam');
  });
});

describe('admin moderation authorization', () => {
  it('guests and normal members get 403 on every admin action', async () => {
    const p = await makePaste(alice.id);
    for (const who of [null, bob, alice] as const) {
      await as(who);
      expect((await adminListGET(json('/api/admin/pastes', 'GET'))).status).toBe(403);
      expect((await adminPATCH(json(`/api/admin/pastes/${p.id}`, 'PATCH', { action: 'unlist' }), ctx(p.id))).status).toBe(403);
      expect((await adminDELETE(json(`/api/admin/pastes/${p.id}`, 'DELETE'), ctx(p.id))).status).toBe(403);
    }
    const db = await getDb();
    const [still] = await db.select().from(pastes).where(eq(pastes.id, p.id));
    expect(still.visibility).toBe('public');
  });

  it('cross-site writes to report and admin endpoints are blocked', async () => {
    for (const path of ['/api/pastes/x/report', '/api/admin/pastes/x']) {
      const res = await middleware(
        new NextRequest(`http://localhost:3000${path}`, { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' } }),
      );
      expect(res.status).toBe(403);
    }
  });
});

describe('admin moderation actions', () => {
  it('lists reported pastes first and never exposes protected content', async () => {
    const reported = await makePaste(alice.id);
    const locked = await makePaste(alice.id, { passwordHash: await hashPassword('lock') });
    await as(bob);
    await report(reported.id, 'malware');
    await report(locked.id, 'illegal');

    await as('admin');
    const res = await adminListGET(json('/api/admin/pastes?reported=1', 'GET'));
    expect(res.status).toBe(200);
    const { pastes: rows } = await res.json();
    const ids = rows.map((r: { id: string }) => r.id);
    expect(ids).toContain(reported.id);
    expect(ids).toContain(locked.id);
    const lockedRow = rows.find((r: { id: string }) => r.id === locked.id);
    expect(lockedRow.preview).toBe('');
    expect(lockedRow.locked).toBe(true);
    expect(JSON.stringify(rows)).not.toContain('passwordHash');
    expect(rows.find((r: { id: string }) => r.id === reported.id).reasons).toBe('malware');
  });

  it('search matches title, treats wildcards literally', async () => {
    const p = await makePaste(alice.id, { title: 'Needle_100%' });
    await makePaste(alice.id, { title: 'NeedleX100Y' });
    await as('admin');
    const res = await adminListGET(json(`/api/admin/pastes?q=${encodeURIComponent('needle_100%')}`, 'GET'));
    const { pastes: rows } = await res.json();
    expect(rows.map((r: { id: string }) => r.id)).toEqual([p.id]);
  });

  it('unlist removes a paste from public listings and clears its reports; relist restores it', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    await report(p.id);
    expect(await listed(p.id)).toBe(true);

    await as('admin');
    const res = await adminPATCH(json(`/api/admin/pastes/${p.id}`, 'PATCH', { action: 'unlist' }), ctx(p.id));
    expect(res.status).toBe(200);
    expect(await listed(p.id)).toBe(false);
    const db = await getDb();
    expect(await db.select().from(pasteReports).where(eq(pasteReports.pasteId, p.id))).toHaveLength(0);

    await adminPATCH(json(`/api/admin/pastes/${p.id}`, 'PATCH', { action: 'relist' }), ctx(p.id));
    expect(await listed(p.id)).toBe(true);
  });

  it('dismiss clears reports but keeps the paste public', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    await report(p.id);
    await as('admin');
    await adminPATCH(json(`/api/admin/pastes/${p.id}`, 'PATCH', { action: 'dismiss' }), ctx(p.id));
    const db = await getDb();
    expect(await db.select().from(pasteReports).where(eq(pasteReports.pasteId, p.id))).toHaveLength(0);
    expect(await listed(p.id)).toBe(true);
  });

  it('rejects unknown actions and missing pastes', async () => {
    await as('admin');
    expect((await adminPATCH(json('/api/admin/pastes/x', 'PATCH', { action: 'nuke' }), ctx('x'))).status).toBe(400);
    expect((await adminPATCH(json('/api/admin/pastes/x', 'PATCH', { action: 'unlist' }), ctx('x'))).status).toBe(404);
    expect((await adminDELETE(json('/api/admin/pastes/x', 'DELETE'), ctx('x'))).status).toBe(404);
  });

  it('delete removes any paste and its reports', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    await report(p.id);
    await as('admin');
    expect((await adminDELETE(json(`/api/admin/pastes/${p.id}`, 'DELETE'), ctx(p.id))).status).toBe(200);
    const db = await getDb();
    expect(await db.select().from(pastes).where(eq(pastes.id, p.id))).toHaveLength(0);
    expect(await db.select().from(pasteReports).where(eq(pasteReports.pasteId, p.id))).toHaveLength(0);
  });
});

describe('privacy boundaries moderation must not weaken', () => {
  it('only the owner can delete through the member endpoint', async () => {
    const p = await makePaste(alice.id);
    await as(bob);
    expect((await ownerDELETE(json(`/api/pastes/${p.id}`, 'DELETE'), ctx(p.id))).status).toBe(404);
    await as(null);
    expect((await ownerDELETE(json(`/api/pastes/${p.id}`, 'DELETE'), ctx(p.id))).status).toBe(401);
    await as(alice);
    expect((await ownerDELETE(json(`/api/pastes/${p.id}`, 'DELETE'), ctx(p.id))).status).toBe(200);
  });

  it('raw view refuses protected (403) and expired (410) pastes', async () => {
    const locked = await makePaste(alice.id, { passwordHash: await hashPassword('lock') });
    const expired = await makePaste(alice.id, { expiresAt: new Date(Date.now() - 1000) });
    const lockedRes = await rawGET(new Request(`http://localhost/p/${locked.id}/raw`), ctx(locked.id));
    expect(lockedRes.status).toBe(403);
    expect(await lockedRes.text()).not.toContain('secret body');
    const expiredRes = await rawGET(new Request(`http://localhost/p/${expired.id}/raw`), ctx(expired.id));
    expect([404, 410]).toContain(expiredRes.status);
  });

  it('unlisted, protected and expired pastes are never publicly listed', async () => {
    const unlisted = await makePaste(alice.id, { visibility: 'unlisted' });
    const locked = await makePaste(alice.id, { passwordHash: 'x' });
    const expired = await makePaste(alice.id, { expiresAt: new Date(Date.now() - 1000) });
    for (const p of [unlisted, locked, expired]) expect(await listed(p.id)).toBe(false);
  });
});
