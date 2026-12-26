import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { adminDeletePaste, dismissReports, setPasteVisibility } from '@/lib/moderation';

type Props = { params: Promise<{ id: string }> };

/** Moderation actions: unlist (removes from every public listing), relist, or dismiss reports. */
export async function PATCH(req: Request, { params }: Props) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const action = body?.action;
  const db = await getDb();

  if (action === 'unlist' || action === 'relist') {
    const ok = await setPasteVisibility(db, id, action === 'unlist' ? 'unlisted' : 'public');
    if (!ok) return NextResponse.json({ error: 'Paste not found.' }, { status: 404 });
    if (action === 'unlist') await dismissReports(db, id);
    return NextResponse.json({ ok: true, visibility: action === 'unlist' ? 'unlisted' : 'public' });
  }
  if (action === 'dismiss') {
    await dismissReports(db, id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}

export async function DELETE(_req: Request, { params }: Props) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const { id } = await params;
  const db = await getDb();
  if (!(await adminDeletePaste(db, id))) return NextResponse.json({ error: 'Paste not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
