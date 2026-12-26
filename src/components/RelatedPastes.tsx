import Link from 'next/link';
import { LANG_COLORS } from '@/components/PasteCard';
import { formatViews } from '@/lib/format';
import type { RelatedPaste } from '@/lib/relatedPastes';

export default function RelatedPastes({ items }: { items: RelatedPaste[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="related-heading">
      <p className="eyebrow">Shared DNA</p>
      <h2 id="related-heading" className="mt-2 text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
        More like this
      </h2>
      <p className="mt-1 text-sm text-zinc-500">Public pastes that reuse the same names as this one.</p>
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((r) => (
          <li key={r.id}>
            <Link href={`/p/${r.id}`} className="card flex h-full flex-col gap-3 p-4">
              <span className="line-clamp-2 text-sm font-bold text-white">{r.title}</span>
              <span className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                <span className="h-2 w-2 rounded-full" style={{ background: LANG_COLORS[r.language] ?? '#71717a' }} />
                {r.language}
                {r.username && <span className="truncate">· @{r.username}</span>}
                <span className="ml-auto">{formatViews(r.views)} views</span>
              </span>
              <span className="mt-auto flex flex-wrap gap-1">
                {r.shared.map((term) => (
                  <code key={term} className="dna-chip">{term}</code>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
