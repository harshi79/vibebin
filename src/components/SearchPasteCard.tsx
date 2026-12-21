'use client';

import PasteCard, { type PasteCardData } from './PasteCard';
import HighlightText from './HighlightText';

/** Search-result card: same layout as PasteCard, but matched terms highlight. */
export default function SearchPasteCard({
  paste,
  query,
}: {
  paste: PasteCardData;
  query: string;
}) {
  if (!query) return <PasteCard paste={paste} />;
  return (
    <PasteCard
      paste={paste}
      renderTitle={(t) => <HighlightText text={t} query={query} />}
    />
  );
}