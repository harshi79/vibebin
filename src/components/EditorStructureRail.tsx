'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildCodeMap, LINE_BLANK, LINE_COMMENT, LINE_DECL } from '@/lib/codeAnalysis';

type Props = {
  lines: string[];
  language: string;
  activeLine: number;
  scrollEl: HTMLElement | null;
  onJump: (index: number) => void;
};

const COLORS: Record<number, string> = {
  [LINE_COMMENT]: '#52606d',
  [LINE_DECL]: '#e3b341',
};

export default function EditorStructureRail({ lines, language, activeLine, scrollEl, onJump }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewport, setViewport] = useState({ top: 0, size: 1 });
  const [hoverLabel, setHoverLabel] = useState('');
  const map = useMemo(() => buildCodeMap(lines, language), [lines, language]);

  useEffect(() => {
    if (!scrollEl) return;
    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = scrollEl;
      setViewport({ top: scrollHeight ? scrollTop / scrollHeight : 0, size: scrollHeight ? Math.min(1, clientHeight / scrollHeight) : 1 });
    };
    update();
    scrollEl.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(scrollEl);
    return () => {
      scrollEl.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [scrollEl, lines.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const n = map.heights.length;
    const step = Math.min(4, h / Math.max(n, 1));
    const barH = Math.max(1, step - (step > 2 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const kind = map.kinds[i];
      if (kind === LINE_BLANK) continue;
      const x = 6 + Math.min(map.indents[i], 24) * 0.9;
      const len = Math.max(3, (map.heights[i] / 120) * (w - x - 6));
      ctx.fillStyle = COLORS[kind] ?? `rgba(74, 222, 128, ${Math.max(0.35, 0.9 - map.indents[i] / 30)})`;
      ctx.fillRect(x, i * step, len, barH);
    }
    const active = Math.floor(activeLine / map.bucket);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(0, active * step - 1, 3, Math.max(3, barH + 2));
  }, [map, activeLine]);

  const indexAt = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    const n = map.heights.length;
    const step = Math.min(4, rect.height / Math.max(n, 1));
    const tower = Math.min(n - 1, Math.max(0, Math.floor((clientY - rect.top) / step)));
    return Math.min(lines.length - 1, tower * map.bucket);
  };

  const symbolCount = map.outline.length;
  const coverage = viewport.size < 1;

  return (
    <div className="structure-rail hidden w-[88px] flex-none flex-col border-l-2 border-[color:var(--vb-line-soft)] bg-black/25 md:flex">
      <div className="border-b border-[color:var(--vb-line-soft)] px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500" aria-live="polite">
        <span className="text-[color:var(--vb-accent-2)]">{symbolCount}</span> symbol{symbolCount === 1 ? '' : 's'}
      </div>
      <div className="relative flex-1">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Structure of ${lines.length} lines with ${symbolCount} detected symbols`}
          title={hoverLabel}
          className="absolute inset-0 h-full w-full cursor-pointer"
          onMouseMove={(e) => {
            const i = indexAt(e.clientY);
            const sym = map.outline.find((s) => s.line === i + 1);
            setHoverLabel(sym ? `Line ${i + 1}: ${sym.kind} ${sym.name}` : `Line ${i + 1}`);
          }}
          onClick={(e) => onJump(indexAt(e.clientY))}
        />
        {coverage && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-y border-[color:var(--vb-accent)]/40 bg-white/[0.05]"
            style={{ top: `${viewport.top * 100}%`, height: `${viewport.size * 100}%` }}
          />
        )}
      </div>
      {symbolCount > 0 && (
        <ol className="max-h-[38%] overflow-y-auto border-t border-[color:var(--vb-line-soft)] py-1">
          {map.outline.slice(0, 60).map((sym) => (
            <li key={`${sym.line}-${sym.name}`}>
              <button
                type="button"
                onClick={() => onJump(sym.line - 1)}
                className={`outline-item block w-full truncate px-2 py-0.5 text-left font-mono text-[10px] ${
                  activeLine + 1 >= sym.line ? '' : 'opacity-70'
                }`}
                title={`${sym.kind} ${sym.name} · line ${sym.line}`}
              >
                {sym.name}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
