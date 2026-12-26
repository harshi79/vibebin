'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { lineHash, LINE_COMMENT, LINE_DECL, type CodeMapData } from '@/lib/codeAnalysis';

const CodeSkyline = dynamic(() => import('./CodeSkyline'), {
  ssr: false,
  loading: () => <div className="skyline-stage h-full min-h-[220px]" />,
});

const STORAGE_KEY = 'vibebin:codemap-open';

function lineElements(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-code-lines] [data-line]'));
}

/** First index whose element bottom is below `y` (elements are in document order). */
function firstBelow(els: HTMLElement[], y: number) {
  let lo = 0;
  let hi = els.length - 1;
  let ans = els.length;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (els[mid].getBoundingClientRect().bottom > y) {
      ans = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  return ans;
}

export function goToLine(line: number) {
  window.location.hash = lineHash(line, line);
}

export default function CodeMap({ data }: { data: CodeMapData }) {
  const [open, setOpen] = useState(true);
  const [visible, setVisible] = useState<{ start: number; end: number } | null>(null);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === '0') setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    let els = lineElements();
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (els.length === 0) els = lineElements();
      if (els.length === 0) return;
      const top = firstBelow(els, 72);
      const bottom = firstBelow(els, window.innerHeight) - 1;
      if (top >= els.length || bottom < top) {
        setVisible(null);
        return;
      }
      const start = Number(els[top].dataset.line);
      const end = Number(els[Math.max(top, bottom)].dataset.line);
      setVisible((v) => (v && v.start === start && v.end === end ? v : { start, end }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [open]);

  const toggle = () => {
    setOpen((o) => {
      localStorage.setItem(STORAGE_KEY, o ? '0' : '1');
      return !o;
    });
  };

  const decls = data.kinds.filter((k) => k === LINE_DECL).length;
  const comments = data.kinds.filter((k) => k === LINE_COMMENT).length;
  const commentRatio = data.kinds.length ? Math.round((comments / data.kinds.length) * 100) : 0;

  return (
    <section className="card mb-4 overflow-hidden" aria-label="Code map">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls="code-map-body"
          className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-brand-300 hover:text-brand-200"
        >
          <span className={`inline-block transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden>▸</span>
          Code map
        </button>
        <dl className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-zinc-500">
          <div className="flex gap-1.5"><dt>lines</dt><dd className="text-zinc-300">{data.total.toLocaleString()}</dd></div>
          <div className="flex gap-1.5"><dt>symbols</dt><dd className="text-[color:var(--vb-accent-2)]">{data.outline.length}</dd></div>
          <div className="flex gap-1.5"><dt>comments</dt><dd className="text-zinc-300">{commentRatio}%</dd></div>
          {visible && (
            <div className="flex gap-1.5"><dt>viewing</dt><dd className="text-zinc-300">L{visible.start}–{visible.end}</dd></div>
          )}
        </dl>
        {open && (
          <p className="ml-auto hidden font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-600 md:block">
            Every tower is a line · drag to orbit · click to jump
          </p>
        )}
      </div>

      {!open && (
        <ul hidden>
          {data.outline.map((sym) => (
            <li
              key={`${sym.line}-${sym.name}`}
              data-vb-symbol={sym.name}
              data-vb-symbol-line={sym.line}
              data-vb-symbol-kind={sym.kind}
            />
          ))}
        </ul>
      )}

      {open && (
        <div id="code-map-body" className="grid border-t border-[color:var(--vb-line)] lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="relative h-[240px] sm:h-[280px]">
            <CodeSkyline data={data} visible={visible} onPick={goToLine} />
            <ul className="pointer-events-none absolute bottom-3 left-4 flex gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500" aria-hidden>
              <li className="flex items-center gap-1.5"><span className="h-2 w-2 bg-[color:var(--vb-accent)]" />code</li>
              <li className="flex items-center gap-1.5"><span className="h-2 w-2 bg-[color:var(--vb-accent-2)]" />declaration</li>
              <li className="flex items-center gap-1.5"><span className="h-2 w-2 bg-[#52606d]" />comment</li>
            </ul>
          </div>
          <nav
            aria-label="Paste outline"
            className="max-h-[280px] overflow-y-auto border-t border-[color:var(--vb-line)] p-2 lg:border-l lg:border-t-0"
          >
            {data.outline.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs leading-5 text-zinc-500">
                No functions, classes or headings detected. Click any tower to jump to its line.
              </p>
            ) : (
              <ol className="space-y-0.5">
                {data.outline.map((sym) => {
                  const active = !!visible && sym.line >= visible.start && sym.line <= visible.end;
                  return (
                    <li key={`${sym.line}-${sym.name}`}>
                      <button
                        type="button"
                        data-vb-symbol={sym.name}
                        data-vb-symbol-line={sym.line}
                        data-vb-symbol-kind={sym.kind}
                        onClick={() => goToLine(sym.line)}
                        className={`outline-item flex w-full items-center gap-2 rounded-sm py-1.5 pr-2 text-left ${active ? 'is-active' : ''}`}
                        style={{ paddingLeft: `${8 + sym.depth * 12}px` }}
                      >
                        <span className="w-14 flex-none font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500">{sym.kind}</span>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs">{sym.name}</span>
                        <span className="flex-none font-mono text-[10px] text-zinc-600">{sym.line}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </nav>
        </div>
      )}
    </section>
  );
}
