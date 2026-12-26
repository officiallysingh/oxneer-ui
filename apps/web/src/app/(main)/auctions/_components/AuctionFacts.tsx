import type { ReactNode } from 'react';
import { labelOf, nameOf, type Auction } from '@oxneer/api';

import { directionInWords, offersInWords } from '../_lib/facts-words';

const ACCESS_IN_WORDS: Record<'PUBLIC' | 'PRIVATE', string> = {
  PUBLIC: 'Anyone with an account',
  PRIVATE: 'Invited participants only',
};

function namesOf(entries: readonly { name?: string | null }[] | null | undefined): string[] {
  return (entries ?? []).flatMap((entry) => (entry.name ? [entry.name] : []));
}

/**
 * How the auction runs, as a list of facts. What only the auctioneer cares about (the rounding,
 * the reminders) is left out, and what is on offer has a section of its own. The protocol's three
 * facts are said in the backend's own sentences.
 */
export function AuctionFacts({ auction }: { auction: Auction }) {
  const categories = [...namesOf(auction.categories), ...namesOf(auction.subCategories)].join(', ');
  const protocol = auction.protocol;
  const offers = offersInWords(protocol);

  return (
    <section aria-labelledby="auction-facts">
      <h2 id="auction-facts" className="font-display text-xl font-semibold text-foreground">
        How this auction works
      </h2>
      <dl className="mt-4 grid gap-x-8 border-t border-border sm:grid-cols-2">
        <Fact label="Direction">{directionInWords(auction)}</Fact>
        <Fact label="Who can join">{ACCESS_IN_WORDS[nameOf(auction.accessibility)]}</Fact>
        {offers && <Fact label="Offers">{offers}</Fact>}
        {protocol?.offerVisibility && (
          <Fact label="What participants see of offers">{labelOf(protocol.offerVisibility)}</Fact>
        )}
        {protocol?.participantVisibility && (
          <Fact label="What participants see of each other">
            {labelOf(protocol.participantVisibility)}
          </Fact>
        )}
        <Fact label="Currency">{auction.settings.currency}</Fact>
        <Fact label="Auction time zone">{auction.settings.timeZone}</Fact>
        {categories && <Fact label="Category">{categories}</Fact>}
      </dl>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-border py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children}</dd>
    </div>
  );
}
