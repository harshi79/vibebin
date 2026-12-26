'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function SearchButton() {
  const active = usePathname().startsWith('/search');

  return (
    <Link
      href="/search"
      title="Search public pastes"
      aria-label="Search public pastes"
      className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors ${
        active
          ? 'border-brand-400/60 bg-brand-500/15 text-brand-200'
          : 'border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] text-zinc-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white'
      }`}
    >
      <svg viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
        <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M13.5 13.5 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Link>
  );
}