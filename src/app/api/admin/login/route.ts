import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { getAdminPassword, createAdminSession } from '@/lib/auth';
import { getClientIp } from '@/lib/ip';
import { rateLimitAllow } from '@/lib/rateLimit';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export async function POST(req: Request) {
  const adminPw = getAdminPassword();
  if (!adminPw) {
    return NextResponse.json(
      { error: 'Admin is not configured. Set ADMIN_PASSWORD in your environment.' },
      { status: 503 },
    );
  }
  let body: { password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const ip = await getClientIp();
  if (!(await rateLimitAllow(ip, 'admin_login', WINDOW_MS, MAX_ATTEMPTS))) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }
  const provided = String(body.password ?? '');
  if (provided.length === 0 || !timingSafeEqual(digest(provided), digest(adminPw))) {
    return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  }
  await createAdminSession();
  return NextResponse.json({ ok: true });
}
