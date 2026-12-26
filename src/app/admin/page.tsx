import type { Metadata } from 'next';
import Link from 'next/link';
import { sql } from 'drizzle-orm';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { users, pastes, tags, stickers } from '@/lib/db/schema';
import AdminNav from '@/components/AdminNav';
import AnimatedStat from '@/components/AnimatedStat';
import { countOpenReports } from '@/lib/moderation';

export const metadata: Metadata = { title: 'Admin' };
export const dynamic = 'force-dynamic';

export default async function AdminHome() {
  await requireAdmin();
  const db = await getDb();

  // All stats queries are independent — fetch them in parallel.
  const [[u], [p], [t], [s], [v], openReports] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(users),
    db.select({ n: sql<number>`count(*)` }).from(pastes),
    db.select({ n: sql<number>`count(*)` }).from(tags),
    db.select({ n: sql<number>`count(*)` }).from(stickers),
    db.select({ n: sql<number>`coalesce(sum(${pastes.views}), 0)` }).from(pastes),
    countOpenReports(db),
  ]);

  return (
    <div className="pt-10">
      <AdminNav active="/admin" />
      <h1 className="mt-8 text-4xl font-black uppercase tracking-tight text-white">Admin</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Operate the site: review reported pastes, assign tags to users, manage the tag library, curate the sticker pack, and
        broadcast notifications.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AnimatedStat label="Users" value={Number(u?.n ?? 0)} delay={0} />
        <AnimatedStat label="Pastes" value={Number(p?.n ?? 0)} delay={70} />
        <AnimatedStat label="Total views" value={Number(v?.n ?? 0)} delay={140} />
        <AnimatedStat label="Tags" value={Number(t?.n ?? 0)} delay={210} />
      </div>

      <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/admin/users"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Users</h3>
          <p className="mt-1 text-sm text-zinc-400">Search accounts and assign tags.</p>
        </Link>
        <Link
          href="/admin/pastes"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Moderation</h3>
          <p className="mt-1 text-sm text-zinc-400">
            {openReports > 0
              ? `${openReports} reported paste${openReports === 1 ? '' : 's'} awaiting review.`
              : 'No open reports. Search, unlist or delete any paste.'}
          </p>
        </Link>
        <Link
          href="/admin/tags"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Tags</h3>
          <p className="mt-1 text-sm text-zinc-400">Create the tags you can award.</p>
        </Link>
        <Link
          href="/admin/stickers"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Stickers</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Curate the {Number(s?.n ?? 0)} sticker(s) the rich editor offers.
          </p>
        </Link>
        <Link
          href="/admin/notifications"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Broadcast</h3>
          <p className="mt-1 text-sm text-zinc-400">Send a notification to every registered user.</p>
        </Link>
        <Link
          href="/admin/reservations"
          className="card rounded-lg p-5 transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-brand-400/50"
        >
          <h3 className="font-black uppercase tracking-tight text-white">Username reservations</h3>
          <p className="mt-1 text-sm text-zinc-400">Reserve usernames only you can use.</p>
        </Link>
      </div>
    </div>
  );
}
