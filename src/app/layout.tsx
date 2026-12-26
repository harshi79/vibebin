import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Nav from '@/components/Nav';
import Logo from '@/components/Logo';
import CursorTrail from '@/components/CursorTrail';
import ScrollProgress from '@/components/ScrollProgress';
import CommandPalette from '@/components/CommandPalette';
import { getSessionUser } from '@/lib/auth';
import { loadStickerByToken } from '@/lib/stickerPack.server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-archivo',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vibebin.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'VibeBin — Share pastes and customizable profiles',
    template: '%s · VibeBin',
  },
  description:
    'A fast pastebin for developers. Share code with syntax highlighting, expiring links, password protection, unlisted pastes and rich-text formatting. Custom profiles with animated names, video banners and links.',
  openGraph: {
    type: 'website',
    siteName: 'VibeBin',
    url: siteUrl,
    title: 'VibeBin — Share pastes and customizable profiles',
    description:
      'A fast, private pastebin with syntax highlighting, expiring links, password protection, and rich-text formatting.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VibeBin — Share pastes and customizable profiles',
    description:
      'A fast, private pastebin with syntax highlighting, expiring links, password protection, and rich-text formatting.',
  },
  applicationName: 'VibeBin',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#0c0e10',
  colorScheme: 'dark',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionUser();
  const statusSticker = session?.profile.statusEmoji
    ? await loadStickerByToken(session.profile.statusEmoji)
    : null;

  return (
    <html lang="en" className={`${archivo.variable} ${jetbrainsMono.variable}`}>
      <body className="relative font-sans antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <CursorTrail />
        {/* Scroll progress — fills as the visitor moves down the page. */}
        <ScrollProgress />
        <CommandPalette username={session?.user.username ?? null} />
        {/* Quiet monochrome grid backdrop. */}
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-24 top-24 h-72 w-72 rotate-3 border border-white/[0.03]" />
          <div className="absolute -right-28 bottom-24 h-80 w-80 -rotate-2 border border-white/[0.025]" />
        </div>

        <Nav
          session={
            session
              ? {
                  username: session.user.username,
                  displayName: session.profile?.displayName ?? null,
                  avatarUrl: session.profile?.avatarUrl ?? null,
                  statusEmoji: session.profile?.statusEmoji ?? null,
                  statusSticker,
                }
              : null
          }
        />

        <main id="main" tabIndex={-1} className="mx-auto outline-none w-full max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">{children}</main>

        <footer className="pb-10 sm:pb-12">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
            <div className="glass rounded-xl px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="eyebrow">Built for developers</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-zinc-400">
                    <Link href="/" className="transition-opacity hover:opacity-85" aria-label="VibeBin home">
                      <Logo compact />
                    </Link>
                    <span className="hidden h-4 w-px bg-white/15 sm:block" />
                    <span>Share code, notes, and styled snippets with a polished link.</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs text-zinc-400">
                  <span className="pill">Syntax highlighting</span>
                  <span className="pill">Expiring links</span>
                  <span className="pill">Password protection</span>
                  <span className="pill">Rich text</span>
                </div>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
