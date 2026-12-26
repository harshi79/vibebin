'use client';

import { useEffect } from 'react';

export type RecentPaste = { id: string; title: string; language: string };

export const RECENT_KEY = 'vibebin:recent';
const MAX_RECENT = 8;

export function readRecentPastes(): RecentPaste[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is RecentPaste =>
          !!p && typeof p.id === 'string' && /^[a-z0-9]{4,16}$/.test(p.id) && typeof p.title === 'string' && typeof p.language === 'string',
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export default function RecentPasteTracker({ paste }: { paste: RecentPaste }) {
  useEffect(() => {
    const next = [paste, ...readRecentPastes().filter((p) => p.id !== paste.id)].slice(0, MAX_RECENT);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* storage full or disabled */
    }
  }, [paste]);
  return null;
}
