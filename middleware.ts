import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { getAuthSecretOrNull } from './src/lib/secret';

/**
 * No fallback secret: when AUTH_SECRET is missing, weak, or a known
 * compromised value this is null and every presented token is rejected
 * (protected pages redirect to login / admin login).
 */
function getSecret(): Uint8Array | null {
  return getAuthSecretOrNull();
}

/**
 * Edge guard for authenticated pages.
 * - /dashboard, /settings, /account → require vb_session (user cookie).
 * - /admin (everything except /admin/login) → require vb_admin cookie.
 * Other routes (including /admin/login) are not gated here — the
 * server components do the check themselves so they can render
 * informative messages when the cookie is missing.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Session cookies are SameSite=None (so the app works inside embedded
 * previews), which means the browser attaches them to cross-site POSTs.
 * Every state-changing API call must therefore originate from this site.
 * Requests without Sec-Fetch-Site/Origin are not from a browser page and
 * carry no ambient-credential risk.
 */
function isCrossSiteWrite(req: NextRequest): boolean {
  if (SAFE_METHODS.has(req.method)) return false;
  const site = req.headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin' && site !== 'none';
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  if (path.startsWith('/api/')) {
    if (isCrossSiteWrite(req)) {
      return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
    }
    return NextResponse.next();
  }

  const secret = getSecret();

  if (path.startsWith('/admin') && path !== '/admin/login') {
    const token = req.cookies.get('vb_admin')?.value;
    let ok = false;
    if (token && secret) {
      try {
        const { payload } = await jwtVerify(token, secret);
        ok = payload.admin === true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const url = new URL('/admin/login', req.url);
      url.searchParams.set('next', path);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (
    path.startsWith('/dashboard') ||
    path.startsWith('/settings') ||
    path.startsWith('/account')
  ) {
    const token = req.cookies.get('vb_session')?.value;
    let ok = false;
    if (token && secret) {
      try {
        await jwtVerify(token, secret);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const url = new URL('/login', req.url);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/settings',
    '/settings/:path*',
    '/account',
    '/account/:path*',
    '/admin',
    '/admin/:path*',
    '/api/:path*',
  ],
};
