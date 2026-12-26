import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { listModerationQueue } from '@/lib/moderation';
import AdminNav from '@/components/AdminNav';
import PastesAdminClient from '@/components/PastesAdminClient';

export const metadata: Metadata = { title: 'Moderation · Admin' };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ q?: string; view?: string }> };

export default async function AdminPastesPage({ searchParams }: Props) {
  await requireAdmin();
  const { q = '', view } = await searchParams;
  const reported = view !== 'all';
  const db = await getDb();
  const rows = await listModerationQueue(db, { q, reported });
  return (
    <div className="pt-10">
      <AdminNav active="/admin/pastes" />
      <h1 className="mt-6 text-2xl font-black tracking-tight text-white">Moderation</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Review reported pastes. Unlisting hides a paste from browse, search, profiles and the sitemap while keeping
        its link working; deleting removes it permanently.
      </p>
      <PastesAdminClient initial={rows} initialQuery={q} reported={reported} />
    </div>
  );
}
