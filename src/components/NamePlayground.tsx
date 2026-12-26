'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import NameDisplay from '@/components/NameDisplay';
import { getEffectDef, type NameEffect } from '@/lib/nameEffects';

const SHOWCASE: NameEffect[] = [
  'rainbow', 'gold', 'neon', 'glitch-rgb', 'aurora', 'fire', 'ice', 'holographic', 'matrix', 'typewriter', 'ocean', 'vhs',
];

const PALETTES = [
  { label: 'Phosphor', from: '#4ade80', to: '#e3b341' },
  { label: 'Tide', from: '#22d3ee', to: '#3b82f6' },
  { label: 'Ember', from: '#f97316', to: '#facc15' },
  { label: 'Bloom', from: '#f472b6', to: '#fb7185' },
];

const MAX_NAME = 20;

export default function NamePlayground() {
  const [name, setName] = useState('yourname');
  const [index, setIndex] = useState(0);
  const [palette, setPalette] = useState(0);
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    if (!autoplay) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAutoplay(false);
      return;
    }
    const t = setInterval(() => setIndex((i) => (i + 1) % SHOWCASE.length), 2600);
    return () => clearInterval(t);
  }, [autoplay]);

  const effect = SHOWCASE[index];
  const label = getEffectDef(effect)?.label ?? effect;
  const colors = PALETTES[palette];
  const display = name.trim() || 'yourname';

  return (
    <div className="card flex h-full flex-col overflow-hidden">
      <div
        className="playground-stage grid min-h-[132px] place-items-center border-b border-[color:var(--vb-line)] px-4 py-8"
      >
        <NameDisplay
          key={`${effect}-${display}`}
          text={`@${display}`}
          from={colors.from}
          to={colors.to}
          style="gradient"
          effect={effect}
          className="break-all text-center font-display text-3xl font-black sm:text-4xl"
        />
        <span className="sr-only" aria-live={autoplay ? 'off' : 'polite'}>
          Showing the {label} effect
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Your name</span>
          <input
            value={name}
            maxLength={MAX_NAME}
            onChange={(e) => setName(e.target.value.replace(/\s+/g, ''))}
            className="input mt-1.5 w-full font-mono"
            spellCheck={false}
            autoComplete="off"
          />
        </label>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            Effect · <span className="text-zinc-300">{label}</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SHOWCASE.map((id, i) => (
              <button
                key={id}
                type="button"
                aria-pressed={i === index}
                onClick={() => {
                  setIndex(i);
                  setAutoplay(false);
                }}
                className="effect-chip rounded-sm px-2 py-1 font-mono text-[11px]"
              >
                {getEffectDef(id)?.label ?? id}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Color palette">
          {PALETTES.map((p, i) => (
            <button
              key={p.label}
              type="button"
              aria-label={`${p.label} colors`}
              aria-pressed={i === palette}
              onClick={() => setPalette(i)}
              className="h-7 w-7 rounded-sm border-2 transition-transform hover:-translate-y-0.5"
              style={{
                background: `linear-gradient(135deg, ${p.from}, ${p.to})`,
                borderColor: i === palette ? '#fff' : 'var(--vb-line)',
              }}
            />
          ))}
          <button
            type="button"
            onClick={() => setAutoplay((a) => !a)}
            className="ml-auto font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500 transition-colors hover:text-zinc-200"
          >
            {autoplay ? 'Pause' : 'Autoplay'}
          </button>
        </div>

        <Link
          href="/register"
          className="mt-auto font-mono text-xs font-bold uppercase tracking-[0.18em] text-brand-300 transition-colors hover:text-brand-200"
        >
          Claim this look →
        </Link>
      </div>
    </div>
  );
}
