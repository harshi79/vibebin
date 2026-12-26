'use client';

import { useEffect, useState } from 'react';

const CODE_LINES: Array<Array<{ text: string; cls?: string }>> = [
  [{ text: 'const ', cls: 'hljs-keyword' }, { text: 'invalidate', cls: 'hljs-title function_' }, { text: ' = (', cls: undefined }, { text: 'keys: string[]', cls: 'hljs-params' }, { text: ') => {', cls: undefined }],
  [{ text: '  for ', cls: 'hljs-keyword' }, { text: '(const ', cls: 'hljs-keyword' }, { text: 'key ', cls: undefined }, { text: 'of ', cls: 'hljs-keyword' }, { text: 'keys) {', cls: undefined }],
  [{ text: '    cache.', cls: undefined }, { text: 'delete', cls: 'hljs-title function_' }, { text: '(key.', cls: undefined }, { text: 'trim', cls: 'hljs-title function_' }, { text: '());', cls: undefined }],
  [{ text: '  }', cls: undefined }],
  [{ text: '  return ', cls: 'hljs-keyword' }, { text: '{ ok: true, count: keys.', cls: undefined }, { text: 'length', cls: 'hljs-property' }, { text: ' };', cls: undefined }],
  [{ text: '};', cls: undefined }],
];

/** Demo paste that types itself in, line by line, when scrolled into view. */
export default function TypingDemoCard() {
  const [shown, setShown] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = document.getElementById('typing-demo');
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setShown(CODE_LINES.length);
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started || shown >= CODE_LINES.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : 420);
    return () => clearTimeout(t);
  }, [started, shown]);

  const done = shown >= CODE_LINES.length;

  return (
    <div id="typing-demo" className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="window-dots" aria-hidden>
            <span className="window-dot bg-red-500/80" />
            <span className="window-dot bg-amber-400/80" />
            <span className="window-dot bg-emerald-400/80" />
          </span>
          <span className="truncate font-mono text-xs text-zinc-400">cache-invalidate.ts</span>
        </div>
        <span className="pill !py-1 !text-[11px]">
          <span className="h-2 w-2 rounded-full bg-[#3178c6]" />
          TypeScript
        </span>
      </div>

      <pre className="min-h-[172px] overflow-x-auto bg-[color:var(--vb-inset)] p-4 font-mono text-[12.5px] leading-6 text-zinc-300 sm:p-5 sm:text-[13px]">
        <code>
          {CODE_LINES.slice(0, shown).map((line, i) => (
            <span key={i} className="page-enter block whitespace-pre">
              {line.map((seg, j) => (
                <span key={j} className={seg.cls}>
                  {seg.text}
                </span>
              ))}
            </span>
          ))}
          {!done && (
            <span className="hero-caret" aria-hidden />
          )}
        </code>
      </pre>

      <div className="flex flex-wrap items-center gap-2 border-t border-[color:var(--vb-line)] px-4 py-3 text-xs text-zinc-500">
        <span className="pill">👁 1,204</span>
        <span className="pill">♥ 87</span>
        <span className="pill">2h ago</span>
        <span className="pill">@nova</span>
      </div>
    </div>
  );
}
