/**
 * Sessions are bound to the password they were issued under: changing or
 * resetting the password ends every older session.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { SignJWT } from 'jose';

const tmpDir = mkdtempSync(join(tmpdir(), 'vibebin-session-pw-test-'));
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
import { users } from '@/lib/db/schema';
import { createSession, getSessionUser, hashPassword } from '@/lib/auth';
import { changePassword } from '@/lib/passwordReset';

describe('password-bound sessions', () => {
  it('a session issued before a password change stops working', async () => {
    const db = await getDb();
    const [user] = await db
      .insert(users)
      .values({ id: randomUUID(), username: `pw${Date.now()}`, passwordHash: await hashPassword('old-pass-1'), createdAt: new Date() })
      .returning();

    await createSession(user);
    const stolen = cookieJar.get('vb_session')!;
    expect((await getSessionUser())?.user.id).toBe(user.id);

    expect(await changePassword(user.id, 'old-pass-1', 'new-pass-2')).toEqual({ ok: true });
    expect(await getSessionUser()).toBeNull();

    const [fresh] = await db.select().from(users).where(eq(users.id, user.id));
    await createSession(fresh);
    expect((await getSessionUser())?.user.id).toBe(user.id);

    cookieJar.set('vb_session', stolen);
    expect(await getSessionUser()).toBeNull();
  });

  async function makeUser() {
    const db = await getDb();
    const [user] = await db
      .insert(users)
      .values({ id: randomUUID(), username: `pw${randomUUID().slice(0, 8)}`, passwordHash: await hashPassword('pass-123'), createdAt: new Date() })
      .returning();
    return user;
  }

  async function signRaw(claims: Record<string, unknown>) {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET));
  }

  it('refuses legacy tokens that carry no password fingerprint', async () => {
    const user = await makeUser();
    cookieJar.set('vb_session', await signRaw({ uid: user.id, username: user.username }));
    expect(await getSessionUser()).toBeNull();
  });

  it('refuses a token with a forged fingerprint', async () => {
    const user = await makeUser();
    cookieJar.set('vb_session', await signRaw({ uid: user.id, username: user.username, pv: 'AAAAAAAAAAAAAAAA' }));
    expect(await getSessionUser()).toBeNull();
  });

  it('refuses a token signed with a different secret', async () => {
    const user = await makeUser();
    const token = await new SignJWT({ uid: user.id, username: user.username, pv: 'x' })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('another-secret-0123456789-abcdef0123456789'));
    cookieJar.set('vb_session', token);
    expect(await getSessionUser()).toBeNull();
  });

  it('a valid session stops working once the account is deleted', async () => {
    const user = await makeUser();
    await createSession(user);
    expect((await getSessionUser())?.user.id).toBe(user.id);
    const db = await getDb();
    await db.delete(users).where(eq(users.id, user.id));
    expect(await getSessionUser()).toBeNull();
  });
});
