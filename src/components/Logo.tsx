import { useId } from 'react';

/**
 * VibeBin logo mark — a "V" prompt glyph inside a liquid glass tile.
 */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  const id = `vb${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1b2b36" />
          <stop offset="1" stopColor="#081018" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#5eead4" stopOpacity="0.25" />
          <stop offset="1" stopColor="#f6c177" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`${id}-v`} x1="19" y1="18" x2="45" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#99f6e4" />
          <stop offset="1" stopColor="#7dd3fc" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect x="2" y="2" width="60" height="60" rx="18" />
        </clipPath>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill={`url(#${id}-tile)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <ellipse cx="22" cy="6" rx="34" ry="16" fill="#ffffff" fillOpacity="0.1" />
      </g>
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="17.25" stroke={`url(#${id}-rim)`} strokeWidth="1.5" />
      <path
        d="M19 19 32 45 45 19"
        stroke={`url(#${id}-v)`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="46" r="3.5" fill="#f6c177" />
    </svg>
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className={compact ? 'h-6 w-6' : 'h-8 w-8'} />
      <span
        className={`font-display font-semibold tracking-tight text-white ${compact ? 'text-sm' : 'text-[17px] leading-none'}`}
      >
        Vibe<span className="text-brand-400">Bin</span>
      </span>
    </span>
  );
}
