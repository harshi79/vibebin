/**
 * Splits text into matched / unmatched segments for search-term highlighting.
 * Case-insensitive: finds every occurrence of `query` (as-is; the caller has
 * already trimmed/capped it) in `text`. Adjacent matches merge naturally.
 */
export type HighlightSegment = { text: string; hit: boolean };

export function splitOnQuery(text: string, query: string): HighlightSegment[] {
  const q = query.trim();
  if (!q) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const segments: HighlightSegment[] = [];
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(needle, i);
    if (idx === -1) {
      segments.push({ text: text.slice(i), hit: false });
      break;
    }
    if (idx > i) segments.push({ text: text.slice(i, idx), hit: false });
    segments.push({ text: text.slice(idx, idx + needle.length), hit: true });
    i = idx + needle.length;
  }
  return segments;
}