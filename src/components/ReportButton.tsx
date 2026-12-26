'use client';

import { useEffect, useRef, useState } from 'react';

const REASONS = [
  { id: 'spam', label: 'Spam or scam' },
  { id: 'abuse', label: 'Harassment or hate' },
  { id: 'illegal', label: 'Illegal content or leaked data' },
  { id: 'malware', label: 'Malware or exploit' },
  { id: 'other', label: 'Something else' },
] as const;

/** Lets a member flag a paste for admin review; guests are sent to sign up first. */
export default function ReportButton({
  pasteId,
  guest,
  className,
}: {
  pasteId: string;
  guest: boolean;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function sendToRegister() {
    window.location.href = `/register?next=${encodeURIComponent(`/p/${pasteId}`)}`;
  }

  async function submit(reason: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/pastes/${encodeURIComponent(pasteId)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      if (res.status === 401) return sendToRegister();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send report.');
      setDone(true);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send report.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative inline-flex items-center gap-1.5">
      <button
        ref={toggleRef}
        type="button"
        className={className}
        disabled={done}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (guest ? sendToRegister() : setOpen((o) => !o))}
      >
        {done ? 'Reported' : 'Report'}
      </button>
      <span role="status" className="sr-only">
        {done ? 'Thanks. An admin will review this paste.' : ''}
      </span>
      {error && <span className="text-xs text-red-300">{error}</span>}
      {open && (
        <div
          role="menu"
          aria-label="Report reason"
          className="card absolute right-0 top-full z-30 mt-2 w-64 p-1.5 animate-pop"
        >
          <p className="px-2.5 pb-1.5 pt-1 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Why are you reporting this?
          </p>
          {REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => submit(r.id)}
              className="block w-full rounded-md px-2.5 py-2 text-left text-sm text-zinc-200 transition-colors hover:bg-[color:var(--vb-panel-2)] hover:text-white focus-visible:bg-[color:var(--vb-panel-2)] disabled:opacity-50"
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
