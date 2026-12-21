import Link from 'next/link';
import Reveal from '@/components/Reveal';

const LANGUAGES = [
  'TypeScript', 'Python', 'Rust', 'Go', 'JavaScript', 'C++', 'SQL', 'Swift',
  'Kotlin', 'Ruby', 'PHP', 'Java', 'Bash', 'CSS', 'HTML', 'JSON', 'YAML', 'Markdown',
];

const FEATURES = [
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
    title: 'Syntax highlighting',
    text: '60+ languages, raw view, and one-click download.',
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <rect x="3.5" y="8.5" width="13" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6.5 8.5V6a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
    title: 'Private by default',
    text: 'Passwords, expiring links, and unlisted sharing.',
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <path d="M4 6.5h9M13 6.5h.4M4 10h4.5M11 10h5M4 13.5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Rich text',
    text: 'Fonts, colors, stickers, and GIFs in one editor.',
  },
];

const NAME_STYLES = [
  { username: '@nova', label: 'Rainbow', className: 'effect-rainbow' },
  { username: '@kaede', label: 'Gold', className: 'effect-gold' },
  { username: '@vex', label: 'RGB split', className: 'effect-glitch-rgb' },
  { username: '@reef', label: 'Ocean', className: 'effect-ocean' },
];

export default function HomePage() {
  return (
    <div className="animate-fade-up relative pb-6 pt-10 sm:pt-16 lg:pt-24">
      {/* Decorative watermark — pure CSS, aria-hidden, no content meaning. */}
      <p
        aria-hidden
        className="pointer-events-none absolute -top-2 right-0 hidden select-none font-display font-black uppercase leading-none tracking-tighter text-transparent lg:block"
        style={{ WebkitTextStroke: '2px rgba(255,255,255,0.05)', fontSize: 'clamp(6rem,14vw,11rem)' }}
      >
        VibeBin
      </p>

      <section className="relative mx-auto flex max-w-4xl flex-col items-start text-left">
        <p className="eyebrow">Fast, private sharing</p>

        <h1 className="mt-7 max-w-3xl text-balance text-4xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-6xl sm:leading-[0.95] lg:text-7xl">
          Share code and text with a{' '}
          <span
            className="text-transparent"
            style={{ WebkitTextStroke: '2px var(--vb-accent-2)' }}
          >
            link
          </span>
          <span className="hero-caret" aria-hidden />
          {' '}worth opening.
        </h1>

        <p className="mt-6 max-w-2xl text-pretty text-sm leading-7 text-zinc-400 sm:text-lg sm:leading-8">
          VibeBin is a fast, private pastebin with syntax highlighting, expiring links, password
          protection, and rich-text formatting. No account required.
        </p>

        <div className="mt-9 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <Link href="/paste" className="btn-primary w-full !px-7 !py-3.5 text-base uppercase tracking-wide sm:w-auto">
            Create paste
          </Link>
          <span className="font-mono text-xs uppercase tracking-[0.18em] text-zinc-500">
            Free · No account required
          </span>
        </div>

        {/* Language ticker — pausable marquee of supported highlighting. */}
        <div className="marquee mt-12 w-full max-w-2xl" aria-hidden>
          <div className="marquee-track">
            {[...LANGUAGES, ...LANGUAGES].map((lang, i) => (
              <span
                key={`${lang}-${i}`}
                className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-600"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Product proof — a real-looking paste beside the name-effect showcase. */}
      <section className="mx-auto mt-16 max-w-6xl sm:mt-24">
        <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
          <Reveal className="lg:col-span-3">
            <p className="eyebrow">What you share</p>
            <h2 className="mt-3 text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
              Pastes that look this good
            </h2>
            <div className="mt-5">
              <DemoPasteCard />
            </div>
          </Reveal>

          <Reveal delay={120} className="lg:col-span-2">
            <p className="eyebrow">Who you are</p>
            <h2 className="mt-3 text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
              Names with attitude
            </h2>
            <div className="card mt-5 flex flex-col gap-3 p-5 sm:p-6">
              <p className="text-sm leading-6 text-zinc-400">
                Every profile can wear one of 60+ animated name effects — gradients, neon, glitch,
                fire, arcade. Pick yours in the Profile Studio.
              </p>
              <div className="mt-1 space-y-2.5">
                {NAME_STYLES.map((style) => (
                  <div
                    key={style.username}
                    className="surface-subtle flex items-center justify-between gap-3 rounded-md px-3.5 py-2.5"
                  >
                    <span className={`font-display text-base font-bold ${style.className}`}>
                      {style.username}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      {style.label}
                    </span>
                  </div>
                ))}
              </div>
              <Link
                href="/register"
                className="mt-1 font-mono text-xs font-bold uppercase tracking-[0.18em] text-brand-300 transition-colors hover:text-brand-200"
              >
                Claim a name →
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl sm:mt-24">
        <div className="grid gap-5 sm:grid-cols-3">
          {FEATURES.map((feature, i) => (
            <Reveal key={feature.title} delay={i * 90}>
            <div
              className="card group flex flex-col gap-4 p-5 transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-md border-2 border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] text-brand-300 shadow-[2px_2px_0_0_var(--vb-ink)]">
                  {feature.icon}
                </span>
                <span className="font-mono text-xs font-bold text-zinc-600">
                  0{i + 1}
                </span>
              </div>
              <div>
                <h2 className="text-base font-black uppercase tracking-tight text-white">
                  {feature.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{feature.text}</p>
              </div>
            </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl sm:mt-20">
        <Reveal>
        <div className="glass flex flex-col items-start gap-5 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <h2 className="font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
              Ready in one click
            </h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Paste, style, share. Your link is live before the tab loses focus.
            </p>
          </div>
          <Link href="/paste" className="btn-primary !px-7 !py-3.5 text-base uppercase tracking-wide">
            Create paste
          </Link>
        </div>
        </Reveal>
      </section>
    </div>
  );
}

function DemoPasteCard() {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b-2 border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] px-4 py-2.5">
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

      <pre className="overflow-x-auto bg-[color:var(--vb-inset)] p-4 font-mono text-[12.5px] leading-6 text-zinc-300 sm:p-5 sm:text-[13px]">
        <code>
          <span className="hljs-keyword">const</span> <span className="hljs-title function_">invalidate</span> = {'('}
          <span className="hljs-params">keys: string[]</span>{')'} {'=>'} {'{\n'}
          {'  '}<span className="hljs-keyword">for</span> {'('}<span className="hljs-keyword">const</span> key{' '}
          <span className="hljs-keyword">of</span> keys{')'} cache.{'\n'}
          {'    '}<span className="hljs-title function_">delete</span>(key.{'\n'}
          {'      '}<span className="hljs-title function_">trim</span>());{'\n'}
          {'  '}
          <span className="hljs-keyword">return</span> {'{'} <span className="hljs-attr">ok</span>{'} '},{' '}
          <span className="hljs-attr">count</span>: keys.<span className="hljs-property">length</span> {'};'};{'\n'}
          {'}'};
        </code>
      </pre>

      <div className="flex flex-wrap items-center gap-2 border-t-2 border-[color:var(--vb-line)] px-4 py-3 text-xs text-zinc-500">
        <span className="pill">👁 1,204</span>
        <span className="pill">♥ 87</span>
        <span className="pill">2h ago</span>
        <span className="pill">@nova</span>
      </div>
    </div>
  );
}
