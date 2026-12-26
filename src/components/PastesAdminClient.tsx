'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ModerationRow } from '@/lib/moderation';

const BTN =
  'rounded-md border border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-zinc-300 transition-colors hover:border-[#3d454e] hover:text-white disabled:opacity-50';
const DANGER_BTN =
  'rounded-md border border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-zinc-300 transition-colors hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50';

export default function PastesAdminClient({
  initial,
  initialQuery,
  reported,
}: {
  initial: ModerationRow[];
  initialQuery: string;
  reported: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState(initialQuery);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => setRows(initial), [initial]);

  function href(view: 'reported' | 'all', query = q) {
    const params = new URLSearchParams();
    if (view === 'all') params.set('view', 'all');
    if (query.trim()) params.set('q', query.trim());
    const s = params.toString();
    return `/admin/pastes${s ? `?${s}` : ''}`;
  }

  function search(e: React.FormEvent) {
    e.preventDefault();
    router.push(href(reported ? 'reported' : 'all'));
  }

  async function act(row: ModerationRow, action: 'unlist' | 'relist' | 'dismiss' | 'delete') {
    if (action === 'delete' && !confirm(`Permanently delete “${row.title}”? This cannot be undone.`)) return;
    setBusyId(row.id);
    setError('');
    const res = await fetch(`/api/admin/pastes/${encodeURIComponent(row.id)}`, {
      method: action === 'delete' ? 'DELETE' : 'PATCH',
      headers: action === 'delete' ? undefined : { 'Content-Type': 'application/json' },
      body: action === 'delete' ? undefined : JSON.stringify({ action }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error || 'That action failed.');
      return;
    }
    setRows((prev) => {
      if (action === 'delete') return prev.filter((r) => r.id !== row.id);
      if (reported && action !== 'relist') return prev.filter((r) => r.id !== row.id);
      return prev.map((r) =>
        r.id === row.id
          ? {
              ...r,
              visibility: action === 'unlist' ? 'unlisted' : action === 'relist' ? 'public' : r.visibility,
              reports: action === 'relist' ? r.reports : 0,
              reasons: action === 'relist' ? r.reasons : '',
            }
          : r,
      );
    });
    router.refresh();
  }

  return (
    <div className="admin-panel-content mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5" role="tablist" aria-label="Moderation view">
          {(['reported', 'all'] as const).map((v) => {
            const on = (v === 'reported') === reported;
            return (
              <Link
                key={v}
                href={href(v)}
                role="tab"
                aria-selected={on}
                className={`rounded-md border-2 px-3 py-1.5 text-xs font-bold uppercase tracking-wide ${
                  on
                    ? 'border-brand-400/70 bg-brand-600/25 text-white'
                    : 'border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] text-zinc-400 hover:text-white'
                }`}
              >
                {v === 'reported' ? 'Reported' : 'All pastes'}
              </Link>
            );
          })}
        </div>
        <form onSubmit={search} className="flex w-full gap-2 sm:w-auto">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={100}
            placeholder="Title, id or username"
            aria-label="Search pastes"
            className="input w-full sm:w-72"
          />
          <button type="submit" className="btn-primary px-4 text-sm">
            Search
          </button>
        </form>
      </div>

      {error && (
        <p role="alert" className="feedback-error rounded-md px-3 py-2 text-sm">
          {error}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[color:var(--vb-line)] p-10 text-center text-zinc-400">
          {reported ? 'No open reports. Nothing needs review right now.' : 'No pastes match.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/p/${r.id}`} target="_blank" className="truncate font-bold text-white hover:underline">
                    {r.title || 'Untitled'}
                  </Link>
                  <span className="pill !py-0.5 !text-xs">{r.visibility === 'unlisted' ? 'Unlisted' : 'Public'}</span>
                  {r.locked && <span className="pill !py-0.5 !text-xs">Protected</span>}
                  {r.reports > 0 && (
                    <span className="rounded-md border border-red-500/50 bg-red-500/10 px-2 py-0.5 text-xs font-bold text-red-300">
                      {r.reports} report{r.reports === 1 ? '' : 's'}
                      {r.reasons ? ` · ${r.reasons.split(',').join(', ')}` : ''}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-xs text-zinc-400">
                  {r.id} · {r.author ? `@${r.author}` : 'guest'} · {new Date(r.createdAt).toLocaleDateString()} ·{' '}
                  {r.views} views
                </p>
                {r.preview && (
                  <pre className="mt-2 max-h-20 overflow-hidden whitespace-pre-wrap break-words rounded-md bg-[color:var(--vb-panel-2)] p-2 font-mono text-xs text-zinc-300">
                    {r.preview}
                  </pre>
                )}
              </div>
              <div className="flex flex-none flex-wrap gap-2">
                {r.visibility === 'public' ? (
                  <button className={BTN} disabled={busyId === r.id} onClick={() => act(r, 'unlist')}>
                    Unlist
                  </button>
                ) : (
                  <button className={BTN} disabled={busyId === r.id} onClick={() => act(r, 'relist')}>
                    Make public
                  </button>
                )}
                {r.reports > 0 && (
                  <button className={BTN} disabled={busyId === r.id} onClick={() => act(r, 'dismiss')}>
                    Dismiss
                  </button>
                )}
                <button className={DANGER_BTN} disabled={busyId === r.id} onClick={() => act(r, 'delete')}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
