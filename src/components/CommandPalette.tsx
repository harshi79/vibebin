'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { lineHash } from '@/lib/codeAnalysis';
import { readRecentPastes, type RecentPaste } from './RecentPasteTracker';

type Command = { id: string; label: string; hint: string; href?: string; run?: () => void; keywords?: string };
type PageSymbol = { name: string; kind: string; line: number };

function readPageContext(): { symbols: PageSymbol[]; lines: number } {
  const symbols = Array.from(document.querySelectorAll<HTMLElement>('[data-vb-symbol]')).map((el) => ({
    name: el.dataset.vbSymbol ?? '',
    kind: el.dataset.vbSymbolKind ?? 'symbol',
    line: Number(el.dataset.vbSymbolLine),
  }));
  const lines = document.querySelectorAll('[data-code-lines] [data-line]').length;
  return { symbols: symbols.filter((s) => s.name && s.line > 0), lines };
}

function jumpTo(line: number) {
  window.location.hash = lineHash(line, line);
}

const MAX_QUERY = 120;

/** Subsequence match score: higher is better, -1 means no match. */
export function scoreCommand(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  const direct = t.indexOf(q);
  if (direct >= 0) return 100 - direct;
  let ti = 0;
  let gaps = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found < 0) return -1;
    gaps += found - ti;
    ti = found + 1;
  }
  return Math.max(1, 50 - gaps);
}

export default function CommandPalette({ username }: { username: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const openRef = useRef(false);
  openRef.current = open;
  const [recent, setRecent] = useState<RecentPaste[]>([]);
  const [page, setPage] = useState<{ symbols: PageSymbol[]; lines: number }>({ symbols: [], lines: 0 });

  const commands = useMemo<Command[]>(() => {
    const base: Command[] = [
      { id: 'new', label: 'Create a paste', hint: 'New', href: '/paste', keywords: 'new write share' },
      { id: 'home', label: 'Home', hint: 'Go to', href: '/' },
      { id: 'search', label: 'Search public pastes', hint: 'Go to', href: '/search', keywords: 'find explore browse' },
    ];
    if (!username) {
      return [
        ...base,
        { id: 'login', label: 'Log in', hint: 'Account', href: '/login', keywords: 'sign in' },
        { id: 'register', label: 'Sign up', hint: 'Account', href: '/register', keywords: 'register create account' },
      ];
    }
    return [
      ...base,
      { id: 'profile', label: 'My profile', hint: `@${username}`, href: `/u/${encodeURIComponent(username)}` },
      { id: 'dashboard', label: 'My pastes', hint: 'Dashboard', href: '/dashboard' },
      { id: 'saved', label: 'Saved posts', hint: 'Bookmarks', href: '/bookmarks', keywords: 'bookmarks' },
      { id: 'notifications', label: 'Notifications', hint: 'Inbox', href: '/notifications', keywords: 'alerts inbox' },
      { id: 'studio', label: 'Profile studio', hint: 'Customize', href: '/settings', keywords: 'name effect banner avatar settings' },
      { id: 'account', label: 'Account & security', hint: 'Account', href: '/account', keywords: 'password email' },
    ];
  }, [username]);

  const results = useMemo(() => {
    const q = query.trim();
    const lineMatch = /^:(\d{1,6})$/.exec(q);
    if (page.lines > 0 && lineMatch) {
      const n = Math.min(Math.max(1, Number(lineMatch[1])), page.lines);
      return [{ id: 'goto', label: `Go to line ${n}`, hint: `of ${page.lines}`, run: () => jumpTo(n) }];
    }
    const symbolCommands = (sq: string, limit: number): Command[] =>
      page.symbols
        .map((sym) => ({ sym, s: scoreCommand(sq, sym.name) }))
        .filter((r) => r.s >= 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, limit)
        .map(({ sym }, i) => ({
          id: `sym-${sym.line}-${i}`,
          label: sym.name,
          hint: `${sym.kind} · L${sym.line}`,
          run: () => jumpTo(sym.line),
        }));
    if (q.startsWith('@')) return symbolCommands(q.slice(1), 30);

    const recentCommands: Command[] = recent.map((p) => ({
      id: `recent-${p.id}`,
      label: p.title || 'Untitled',
      hint: `Recent · ${p.language}`,
      href: `/p/${p.id}`,
      keywords: p.language,
    }));
    const ranked = [...commands, ...recentCommands]
      .map((c) => ({ c, s: Math.max(scoreCommand(q, c.label), scoreCommand(q, c.keywords ?? '') - 10) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s)
      .map((r) => r.c);
    if (q) {
      ranked.push(...symbolCommands(q, 5));
      ranked.push({
        id: 'query',
        label: `Search pastes for “${q}”`,
        hint: 'Search',
        href: `/search?q=${encodeURIComponent(q)}`,
      });
    }
    return ranked;
  }, [commands, query, recent, page]);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        if (target?.isContentEditable) return;
        e.preventDefault();
        if (openRef.current) close();
        else setOpen(true);
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpenRequest = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('vibebin:command-palette', onOpenRequest);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('vibebin:command-palette', onOpenRequest);
    };
  }, [close]);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    setRecent(readRecentPastes().filter((p) => `/p/${p.id}` !== window.location.pathname));
    setPage(readPageContext());
    setQuery('');
    setActive(0);
    const t = requestAnimationFrame(() => inputRef.current?.focus());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(t);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const go = (cmd: Command | undefined) => {
    if (!cmd) return;
    if (cmd.run) {
      close();
      cmd.run();
      return;
    }
    setOpen(false);
    if (cmd.href) router.push(cmd.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % Math.max(results.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
  };

  return (
    <div className="palette-backdrop fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[14vh]" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="palette-panel w-full max-w-xl"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b-2 border-[color:var(--vb-line)] px-4">
          <span className="font-mono text-sm text-brand-400" aria-hidden>$</span>
          <input
            ref={inputRef}
            value={query}
            maxLength={MAX_QUERY}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={page.lines > 0 ? 'Jump anywhere · :42 for a line · @ for symbols' : 'Jump to a page or search pastes…'}
            className="h-14 w-full bg-transparent font-mono text-sm text-white outline-none placeholder:text-zinc-600"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
            aria-autocomplete="list"
            spellCheck={false}
          />
          <kbd className="palette-kbd">Esc</kbd>
        </div>
        <ul id="palette-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li role="option" aria-selected="false" aria-disabled="true" className="px-3 py-6 text-center text-sm text-zinc-400">No matches</li>
          )}
          {results.map((cmd, i) => (
            <li
              key={cmd.id}
              id={`palette-${cmd.id}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(cmd)}
              className="palette-item flex cursor-pointer items-center justify-between gap-3 rounded-sm px-3 py-2.5"
            >
              <span className="truncate text-sm">{cmd.label}</span>
              <span className="flex-none font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">{cmd.hint}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4 border-t border-[color:var(--vb-line)] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-600">
          <span><kbd className="palette-kbd">↑↓</kbd> move</span>
          <span><kbd className="palette-kbd">Enter</kbd> open</span>
          <span className="ml-auto hidden sm:inline"><kbd className="palette-kbd">/</kbd> or <kbd className="palette-kbd">Ctrl K</kbd> anywhere</span>
        </div>
      </div>
    </div>
  );
}
