'use client';

import { useState } from 'react';
import type { AuctionListing } from '@oxneer/api';

import { Picture } from '@/components/common/files/Picture';

import { useListingSearch } from '../../../_hooks/useListingSearch';
import { ListNotRead } from '../ui/ListNotRead';
import { SearchPicker } from '../ui/SearchPicker';

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? words[0]?.[1] ?? '')).toUpperCase() || '?';
}

/** A listing in the search: its picture, its name, and how much of it is free. */
function ListingLine({ listing }: { listing: AuctionListing }) {
  const name = listing.name ?? '';
  const free = listing.quantity?.available;
  const facts = [free == null ? '' : `${free} free`, listing.description ?? '']
    .filter(Boolean)
    .join(' · ');

  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span
        aria-hidden
        className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted"
      >
        <span className="text-[11px] font-semibold text-muted-foreground">{initialsOf(name)}</span>
        {/* The picture that stands for the listing lies over its initials once it is there; a
            listing without a picture answers none, and the initials stay. */}
        <Picture
          address={listing.id ? `/api/v1/listings/${listing.id}/thumbnail/content` : null}
          alt=""
          fallback={null}
          className="absolute inset-0 h-full w-full"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
        {facts && (
          <span className="block truncate text-xs text-muted-foreground" title={facts}>
            {facts}
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * The search for a listing to put into the unit: the catalogue's listings with free stock, by
 * name, narrowed as the person types.
 */
export function ListingPicker({
  selectedIds,
  single,
  onAdd,
}: {
  selectedIds: string[];
  /** A single unit holds one listing: picking another replaces it, and the list closes. */
  single: boolean;
  onAdd: (listing: AuctionListing) => void;
}) {
  const [typed, setTyped] = useState('');
  // Asked when the field is first opened, then as the person types.
  const [asked, setAsked] = useState(false);
  const search = useListingSearch(typed, asked);
  const looked = typed.trim();

  const notice = search.problem ? (
    <ListNotRead what="The listings" onReadAgain={search.readAgain} />
  ) : search.listings.length > 0 || search.isSearching ? null : looked ? (
    `No listing with free stock matches “${looked}”.`
  ) : (
    'No listing has free stock. Add a listing, or free the stock another draft holds.'
  );

  return (
    <SearchPicker
      id="items"
      label="Search listings"
      listLabel="Listings with free stock"
      placeholder="Search listings by name"
      typed={typed}
      onTyped={setTyped}
      onOpen={() => setAsked(true)}
      options={search.listings}
      keyOf={(listing) => listing.id ?? ''}
      isPicked={(listing) => selectedIds.includes(listing.id ?? '')}
      onPick={onAdd}
      renderOption={(listing) => <ListingLine listing={listing} />}
      pickWord={single ? 'Select' : 'Add'}
      pickedWord={single ? 'Selected' : 'Added'}
      closeOnPick={single}
      isSearching={search.isSearching}
      notice={notice}
      footer={`Showing ${search.listings.length} of ${search.total} with free stock.${search.total > search.listings.length ? ' Type a name to narrow the list.' : ''}`}
    />
  );
}
