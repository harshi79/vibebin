'use client';

import { splitOnQuery } from '@/lib/searchHighlight';

/** Renders text with every occurrence of `query` highlighted. */
export default function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  return (
    <>
      {splitOnQuery(text, query).map((seg, i) =>
        seg.hit ? (
          <mark key={i} className="search-hit">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}