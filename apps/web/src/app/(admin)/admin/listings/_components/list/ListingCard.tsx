'use client';

import type { Listing } from '@oxneer/api';

import {
  FiledUnder,
  ListingIdentity,
  StockAndState,
  type ListingRowHandlers,
} from './listingColumns';
import { ListingRowActions } from './ListingRowActions';
import { ListingTags } from '../ListingTags';

interface ListingCardProps {
  listing: Listing;
  handlers: ListingRowHandlers;
  /** Opens the view. */
  onOpen: () => void;
}

/** A listing on a phone, where the table has no room: the same data and actions as a row. */
export function ListingCard({ listing, handlers, onOpen }: ListingCardProps) {
  return (
    <article
      onClick={onOpen}
      className="flex cursor-pointer flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5"
    >
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <ListingIdentity listing={listing} />
        </div>
        <ListingRowActions
          listing={listing}
          actions={handlers.actionsOf(listing)}
          onDelete={handlers.onDelete}
        />
      </div>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <StockAndState listing={listing} />
        <FiledUnder listing={listing} />
      </div>
      <ListingTags tags={listing.tags} />
    </article>
  );
}
