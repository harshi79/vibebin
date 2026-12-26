import Link from 'next/link';
import OrbitalField from '@/components/OrbitalField';

const SUGGESTIONS = [
  { href: '/paste', label: 'Create a paste', description: 'Share code or text in seconds.' },
  { href: '/dashboard', label: 'Dashboard', description: 'Manage your pastes and links.' },
  { href: '/register', label: 'Sign up', description: 'Claim a name and start posting.' },
];

export default function NotFound() {
  return (
    <div className="relative grid min-h-[60vh] place-items-center pt-10 text-center">
      <div aria-hidden className="lost-orbit">
        <OrbitalField />
      </div>
      <div className="animate-pop relative w-full max-w-lg">
        <p className="text-7xl font-black drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)]">
          <span
            className="effect-gradient-text"
            style={{ '--name-from': '#4ade80', '--name-to': '#e3b341' } as React.CSSProperties}
          >
            404
          </span>
        </p>
        <h1 className="mt-3 text-xl font-black uppercase tracking-tight text-white">
          Lost in orbit
        </h1>
        <p className="mt-2 text-zinc-400">
          The page you&apos;re looking for doesn&apos;t exist or the paste was removed.
        </p>

        <div className="mt-7 grid gap-2 text-left">
          {SUGGESTIONS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="surface-subtle group flex items-center justify-between gap-3 rounded-md px-4 py-3 transition-colors hover:border-[color:var(--vb-line)]"
            >
              <span>
                <span className="block text-sm font-bold text-zinc-100 transition-colors group-hover:text-white">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">{item.description}</span>
              </span>
              <span
                className="font-mono text-xs text-zinc-600 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-300"
                aria-hidden
              >
                →
              </span>
            </Link>
          ))}
        </div>

        <Link
          href="/"
          className="mt-6 inline-block font-mono text-xs uppercase tracking-[0.18em] text-zinc-500 transition-colors hover:text-zinc-300"
        >
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
