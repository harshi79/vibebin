import { useId } from 'react';

/**
 * VibeBin logo mark — a "V" prompt glyph on a dark terminal tile.
 * Flat phosphor-green on neutral ink; no gradients.
 */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="10"
        fill="#121518"
        stroke="#2a3037"
        strokeWidth="2"
      />
      <path
        d="M19 18 32 46 45 18"
        stroke="#4ade80"
        strokeWidth="8"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <rect x="38" y="46" width="10" height="5" fill="#e3b341" />
      <defs>
        <clipPath id={id}>
          <rect x="2" y="2" width="60" height="60" rx="10" />
        </clipPath>
      </defs>
    </svg>
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={compact ? 'h-6 w-6' : 'h-8 w-8'} />
      <span
        className={`font-display font-black uppercase tracking-tight text-white ${compact ? 'text-sm' : 'text-[17px] leading-none'}`}
      >
        Vibe<span className="text-brand-400">Bin</span>
      </span>
    </span>
  );
}
