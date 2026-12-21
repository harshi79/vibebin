import type { MetadataRoute } from 'next';
import { getDb } from '@/lib/db';
import { sql } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vibebin.vercel.app';

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/paste`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/search`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/login`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/register`, changeFrequency: 'yearly', priority: 0.4 },
  ];

  try {
    const db = await getDb();
    // Public, non-expiring pastes only — no private or expiring URLs.
    const rows = await db.all<{ id: string; createdAt: string }>(
      sql`SELECT id, created_at as createdAt FROM pastes
          WHERE visibility = 'public' AND password_hash IS NULL
            AND (expires_at IS NULL OR expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now'))
          ORDER BY created_at DESC LIMIT 200`,
    );
    return [
      ...staticRoutes,
      ...rows.map((row) => ({
        url: `${base}/p/${row.id}`,
        lastModified: row.createdAt ? new Date(row.createdAt) : undefined,
        changeFrequency: 'daily' as const,
        priority: 0.7,
        // Private/protected content must never be indexed.
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
