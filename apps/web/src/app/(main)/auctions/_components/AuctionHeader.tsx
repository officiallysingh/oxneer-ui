import { Lock } from 'lucide-react';
import { nameOf, type Auction } from '@oxneer/api';

import { wordsOf } from '@/components/common/auction/direction-words';

function namesOf(entries: readonly { name?: string | null }[] | null | undefined): string[] {
  return (entries ?? []).flatMap((entry) => (entry.name ? [entry.name] : []));
}

/** What the auction is: selling or buying, its categories, its reference, its title and text. */
export function AuctionHeader({ auction }: { auction: Auction }) {
  const kind = [
    wordsOf(auction).side,
    ...namesOf(auction.categories),
    ...namesOf(auction.subCategories),
  ].join(' · ');
  const isPrivate = nameOf(auction.accessibility) === 'PRIVATE';

  return (
    <header>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span>{kind}</span>
        {auction.referenceId && <span className="tabular-nums">{auction.referenceId}</span>}
        {isPrivate && (
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Private
          </span>
        )}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-balance text-foreground md:text-4xl">
        {auction.title}
      </h1>
      {auction.description && (
        <p className="mt-4 max-w-[68ch] leading-relaxed text-muted-foreground">
          {auction.description}
        </p>
      )}
    </header>
  );
}
