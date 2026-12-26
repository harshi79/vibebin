import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { listModerationQueue } from '@/lib/moderation';

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const url = new URL(req.url);
  const db = await getDb();
  const rows = await listModerationQueue(db, {
    q: url.searchParams.get('q') ?? '',
    reported: url.searchParams.get('reported') === '1',
  });
  return NextResponse.json({ pastes: rows });
}
