'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { lineHash, parseLineHash } from '@/lib/codeAnalysis';

type Range = { start: number; end: number };

function lineEl(line: number) {
  return document.querySelector<HTMLElement>(`[data-code-lines] [data-line="${line}"]`);
}

export default function LineNavigator({ total }: { total: number }) {
  const [range, setRange] = useState<Range | null>(null);
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const anchor = useRef<number | null>(null);

  const place = useCallback((r: Range | null) => {
    const a = r && lineEl(r.start);
    const b = r && lineEl(r.end);
    if (!r || !a || !b) {
      setBox(null);
      return;
    }
    const top = a.offsetTop;
    setBox({ top, height: b.offsetTop + b.offsetHeight - top });
  }, []);

  const apply = useCallback(
    (r: Range | null, scroll: boolean) => {
      setRange(r);
      setCopied(false);
      place(r);
      if (r && scroll) {
        const el = lineEl(r.start);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - Math.min(160, window.innerHeight / 4);
          window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
        }
      }
    },
    [place],
  );

  useEffect(() => {
    setHost(document.querySelector<HTMLElement>('[data-code-lines]'));
    const fromHash = () => {
      const r = parseLineHash(window.location.hash, total);
      anchor.current = r?.start ?? null;
      apply(r, true);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [apply, total]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-line-anchor]');
      if (!target || !target.closest('[data-code-lines]')) return;
      const line = Number(target.dataset.lineAnchor);
      if (!Number.isFinite(line)) return;
      e.preventDefault();
      const r =
        e.shiftKey && anchor.current !== null
          ? { start: Math.min(anchor.current, line), end: Math.max(anchor.current, line) }
          : { start: line, end: line };
      if (!e.shiftKey) anchor.current = line;
      history.replaceState(null, '', lineHash(r.start, r.end));
      apply(r, false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [apply]);

  useEffect(() => {
    if (!range) return;
    const host = document.querySelector('[data-code-lines]');
    if (!host) return;
    const ro = new ResizeObserver(() => place(range));
    ro.observe(host);
    return () => ro.disconnect();
  }, [range, place]);

  const copy = async () => {
    if (!range) return;
    const url = `${window.location.origin}${window.location.pathname}${lineHash(range.start, range.end)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const clear = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    anchor.current = null;
    apply(null, false);
  };

  if (!host) return null;

  return createPortal(
    <div
      className="line-highlight"
      style={box ? { top: box.top, height: box.height } : { display: 'none' }}
    >
      {range && (
        <div className="line-highlight-chip">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
            {range.start === range.end ? `L${range.start}` : `L${range.start}–${range.end}`}
          </span>
          <button type="button" onClick={copy} className="line-chip-btn">
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <span className="sr-only" role="status">
            {copied ? 'Line link copied' : ''}
          </span>
          <button type="button" onClick={clear} className="line-chip-btn" aria-label="Clear line selection">
            ×
          </button>
        </div>
      )}
    </div>,
    host,
  );
}
