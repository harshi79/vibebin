import { and, eq } from 'drizzle-orm';
import { getDb } from './db';
import { rateLimits } from './db/schema';

/**
 * Fixed-window rate limiter. Returns true while under the cap.
 * The window resets after `windowMs` of inactivity.
 */
export async function rateLimitAllow(
  key: string,
  kind: string,
  windowMs: number,
  max: number,
): Promise<boolean> {
  const db = await getDb();
  const now = Date.now();
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(rateLimits)
      .where(and(eq(rateLimits.key, key), eq(rateLimits.kind, kind)))
      .limit(1);
    let windowStart: number;
    let count: number;
    if (row && now - row.windowStart.getTime() < windowMs) {
      windowStart = row.windowStart.getTime();
      count = row.count + 1;
    } else {
      windowStart = now;
      count = 1;
    }
    await tx
      .insert(rateLimits)
      .values({ key, kind, windowStart: new Date(windowStart), count })
      .onConflictDoUpdate({
        target: [rateLimits.key, rateLimits.kind],
        set: { windowStart: new Date(windowStart), count },
      });
    return count <= max;
  });
}
