import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { pastes } from '@/lib/db/schema';
import { getSessionUser } from '@/lib/auth';
import { isExpired } from '@/lib/pastes';
import { rateLimitAllow } from '@/lib/rateLimit';
import { isReportReason, reportPaste } from '@/lib/moderation';

export const runtime = 'nodejs';

type Props = { params: Promise<{ id: string }> };

/** Members flag a paste for admin review. One report per member per paste. */
export async function POST(req: Request, { params }: Props) {
  const { id } = await params;
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const reason = body?.reason;
  if (!isReportReason(reason)) return NextResponse.json({ error: 'Pick a reason.' }, { status: 400 });

  const db = await getDb();
  const [paste] = await db
    .select({ id: pastes.id, userId: pastes.userId, expiresAt: pastes.expiresAt })
    .from(pastes)
    .where(eq(pastes.id, id))
    .limit(1);
  if (!paste || isExpired(paste)) return NextResponse.json({ error: 'Paste not found.' }, { status: 404 });
  if (paste.userId === session.user.id) {
    return NextResponse.json({ error: 'You can’t report your own paste.' }, { status: 400 });
  }

  if (!(await rateLimitAllow(session.user.id, 'paste-report', 60 * 60 * 1000, 20))) {
    return NextResponse.json({ error: 'Too many reports. Try again later.' }, { status: 429 });
  }

  await reportPaste(db, paste.id, session.user.id, reason);
  return NextResponse.json({ ok: true });
}
