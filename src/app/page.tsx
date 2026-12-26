import Link from 'next/link';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { pastes, users } from '@/lib/db/schema';
import Reveal from '@/components/Reveal';
import AnimatedStat from '@/components/AnimatedStat';
import TypingDemoCard from '@/components/TypingDemoCard';
import HeroShader from '@/components/HeroShader';

export const dynamic = 'force-dynamic';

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
    title: 'Ship faster',
    text: 'Syntax highlighting for 60+ languages, raw view, and one-click download.',
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <rect x="3.5" y="8.5" width="13" height="8" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6.5 8.5V6a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
    title: 'Stay private',
    text: 'Passwords, expiring links, and unlisted sharing. Public only when you say so.',
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <circle cx="7" cy="6.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M2.5 16.5c.7-2.8 2.4-4.2 4.5-4.2s3.8 1.4 4.5 4.2M13 4.2a2.5 2.5 0 0 1 0 4.6M14.5 12.6c1.4.6 2.4 1.9 3 3.9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Build community',
    text: 'Profiles, followers, reactions, and 60+ animated name effects that turn heads.',
  },
  {
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="m13.5 13.5 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    title: 'Find anything',
    text: 'Full-text search across public pastes, language filters, and personal bookmarks.',
  },
];

const NAME_STYLES = [
  { username: '@nova', label: 'Rainbow', className: 'effect-rainbow' },
  { username: '@kaede', label: 'Gold', className: 'effect-gold' },
  { username: '@vex', label: 'RGB split', className: 'effect-glitch-rgb' },
  { username: '@reef', label: 'Ocean', className: 'effect-ocean' },
];

export default async function HomePage() {
  const db = await getDb();
  const [pasteRow] = await db
    .select({
      n: sql<number>`count(*)`,
      views: sql<number>`coalesce(sum(${pastes.views}), 0)`,
    })
    .from(pastes)
    .where(eq(pastes.visibility, 'public'));
  const [userRow] = await db.select({ n: sql<number>`count(*)` }).from(users);

  const statPastes = Math.max(Number(pasteRow?.n ?? 0), 1);
  const statViews = Number(pasteRow?.views ?? 0);
  const statDevs = Math.max(Number(userRow?.n ?? 0), 1);

  return (
    <div className="animate-fade-up relative pb-6 pt-10 sm:pt-16 lg:pt-24">
      <div aria-hidden className="hero-stage">
        <HeroShader className="absolute inset-0 h-full w-full" />
        <div className="hero-stage-scrim" />
      </div>

      {/* Decorative watermark — pure CSS, aria-hidden, no content meaning. */}
      <p
        aria-hidden
        className="pointer-events-none absolute -top-2 right-0 hidden select-none font-display font-black uppercase leading-none tracking-tighter text-transparent lg:block"
        style={{ WebkitTextStroke: '2px rgba(255,255,255,0.05)', fontSize: 'clamp(6rem,14vw,11rem)' }}
      >
        VibeBin
      </p>

      <section className="relative mx-auto flex max-w-4xl flex-col items-start text-left">
        <p className="eyebrow">$ vibebin --share --public</p>

        <h1 className="mt-7 max-w-3xl text-balance text-4xl font-black uppercase leading-[0.95] tracking-tight text-white sm:text-6xl sm:leading-[0.95] lg:text-7xl">
          Sharing code, at{' '}
          <span
            className="text-transparent"
            style={{ WebkitTextStroke: '2px var(--vb-accent-2)' }}
          >
            terminal
          </span>
          <span className="hero-caret" aria-hidden />
          {' '}speed.
        </h1>

        <p className="mt-6 max-w-2xl text-pretty text-sm leading-7 text-zinc-400 sm:text-lg sm:leading-8">
          VibeBin is a fast, private pastebin with syntax highlighting, expiring links, password
          protection, and rich-text formatting. No account required.
        </p>

        <div className="mt-9 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <Link href="/paste" className="btn-primary w-full !px-7 !py-3.5 text-base uppercase tracking-wide sm:w-auto">
            Create paste
          </Link>
          <Link
            href="/search"
            className="grid w-full place-items-center rounded-md border-2 border-[color:var(--vb-line)] px-7 py-3.5 font-display text-base font-bold uppercase tracking-wide text-zinc-200 transition-colors hover:border-brand-400/60 hover:text-white sm:w-auto"
          >
            Explore pastes
          </Link>
        </div>

        {/* Live numbers, straight from the database. */}
        <div className="mt-9 grid w-full max-w-2xl grid-cols-3 gap-3">
          <AnimatedStat label="Pastes shared" value={statPastes} />
          <AnimatedStat label="Builders" value={statDevs} delay={80} />
          <AnimatedStat label="Paste views" value={statViews} delay={160} />
        </div>

        {/* Fake-but-honest terminal line: the whole product in one command. */}
        <div className="card mt-10 w-full max-w-2xl overflow-hidden">
          <div className="flex items-center gap-3 border-b border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] px-4 py-2.5">
            <span className="window-dots" aria-hidden>
              <span className="window-dot bg-red-500/80" />
              <span className="window-dot bg-amber-400/80" />
              <span className="window-dot bg-emerald-400/80" />
            </span>
            <span className="font-mono text-xs text-zinc-500">vibebin — zsh</span>
          </div>
          <div className="space-y-1.5 bg-[color:var(--vb-inset)] px-4 py-4 font-mono text-[12.5px] leading-6 sm:px-5 sm:text-[13px]">
            <p className="whitespace-pre-wrap text-zinc-300">
              <span className="text-brand-400">$</span> echo &quot;hello, world&quot; | vibebin --expire 24h
            </p>
            <p className="text-zinc-500">
              → https://vibebin.app/p/x7f2k <span className="text-zinc-600">· expires in 24h · public</span>
              <span className="hero-caret ml-1" aria-hidden />
            </p>
          </div>
        </div>

        {/* Language ticker — pausable marquee of supported highlighting. */}
        <div className="marquee mt-10 w-full max-w-2xl" aria-hidden>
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
      <section className="mx-auto mt-20 max-w-6xl sm:mt-28">
        <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
          <Reveal className="lg:col-span-3">
            <p className="eyebrow">What you share</p>
            <h2 className="mt-3 text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
              Pastes that look this good
            </h2>
            <div className="mt-5">
              <TypingDemoCard />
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

      <section className="mx-auto mt-20 max-w-6xl sm:mt-28">
        <Reveal>
          <p className="eyebrow">Why VibeBin</p>
          <h2 className="mt-3 text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
            Built different, on purpose
          </h2>
        </Reveal>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, i) => (
            <Reveal key={feature.title} delay={i * 90}>
              <div className="card group flex h-full flex-col gap-4 p-5 transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-md border border-[color:var(--vb-line)] bg-[color:var(--vb-panel-2)] text-brand-300">
                    {feature.icon}
                  </span>
                  <span className="font-mono text-xs font-bold text-zinc-600">
                    0{i + 1}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">{feature.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl sm:mt-24">
        <Reveal>
          <div className="glass flex flex-col items-start gap-5 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h2 className="font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
                Your first paste is 10 seconds away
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
