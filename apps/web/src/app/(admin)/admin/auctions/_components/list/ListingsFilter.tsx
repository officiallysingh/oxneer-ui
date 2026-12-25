'use client';

import { useId, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { AuctionListing } from '@oxneer/api';
import {
  Button,
  Checkbox,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
  cn,
} from '@oxneer/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { CountBadge } from '@/components/common/admin/FacetFilter';
import { TextAction } from '@/components/common/admin/TextAction';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

import { LISTINGS_SHOWN, listingQueries } from '../../_hooks/listingQueries';
import type { ListingNames } from '../../_hooks/useListingNames';

interface ListingsFilterProps {
  /** The ids of the chosen listings. */
  value: string[];
  onChange: (ids: string[]) => void;
  /** The names of the chosen listings, as far as they are read. */
  names: ListingNames;
}

/** The "Listings" button of the filter bar: the auctions whose unit holds any of the chosen ones. */
export function ListingsFilter({ value, onChange, names }: ListingsFilterProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="border-dashed">
          Listings
          {value.length > 0 && <CountBadge count={value.length} />}
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <ListingsCheckList value={value} onChange={onChange} names={names} autoFocus />
      </PopoverContent>
    </Popover>
  );
}

interface ListingOption {
  id: string;
  name: string;
  /** Where the listing is filed: "Electronics · Mobile". */
  filedUnder: string;
}

function optionOf(listing: AuctionListing): ListingOption | null {
  if (!listing.id) return null;
  return {
    id: listing.id,
    name: listing.name ?? listing.id,
    filedUnder: [listing.category?.name, listing.subCategory?.name].filter(Boolean).join(' · '),
  };
}

/**
 * Listings found by name on the backend, to tick: there are too many to load at once. The
 * chosen ones stay on top, whatever is searched for. Also the body of the phone's filter sheet.
 */
export function ListingsCheckList({
  value,
  onChange,
  names,
  autoFocus = false,
}: ListingsFilterProps & { autoFocus?: boolean }) {
  const searchId = useId();
  const [typed, setTyped] = useState('');
  const phrase = useDebouncedValue(typed.trim());
  const queryClient = useQueryClient();
  const found = useQuery(listingQueries.search(phrase));

  const listings = found.data?.content ?? [];
  const options = listings.flatMap((listing) => optionOf(listing) ?? []);
  const notChosen = options.filter((option) => !value.includes(option.id));
  const total = found.data?.page.totalRecords ?? 0;

  const untick = (id: string) => onChange(value.filter((chosen) => chosen !== id));
  const tick = (id: string) => {
    // What the search answered names the listing at once: its chip need not read it again.
    const listing = listings.find((candidate) => candidate.id === id);
    if (listing) queryClient.setQueryData(listingQueries.one(id).queryKey, listing);
    onChange([...value, id]);
  };
  const nameOfChosen = (id: string) =>
    names.get(id) ?? options.find((option) => option.id === id)?.name ?? id;

  return (
    <div data-slot="listings-check-list">
      <div className="border-b border-border p-2">
        <Label htmlFor={searchId} className="sr-only">
          Search listings by name
        </Label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id={searchId}
            autoFocus={autoFocus}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="Search listings by name"
            maxLength={100}
            className="h-9 pl-8"
          />
        </div>
      </div>

      <div className="max-h-64 overflow-y-auto py-1" role="group" aria-label="Listings">
        {value.map((id) => (
          <ListingRow
            key={id}
            // A listing whose name is not read yet, or that was deleted, is shown by its id.
            option={{ id, name: nameOfChosen(id), filedUnder: '' }}
            checked
            onToggle={untick}
          />
        ))}
        {value.length > 0 && notChosen.length > 0 && <div className="my-1 h-px bg-border" />}

        {found.isPending && <ListingsSkeleton />}
        {found.isError && (
          <div className="px-3 py-3 text-xs text-muted-foreground" role="alert">
            The listings could not be read.{' '}
            <TextAction onClick={() => void found.refetch()}>Try again</TextAction>
          </div>
        )}
        {found.isSuccess && options.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            {phrase ? `No listing matches “${phrase}”` : 'There are no listings yet'}
          </p>
        )}
        {notChosen.map((option) => (
          <ListingRow key={option.id} option={option} checked={false} onToggle={tick} />
        ))}
      </div>

      {(value.length > 0 || total > LISTINGS_SHOWN) && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {total > LISTINGS_SHOWN
              ? `First ${LISTINGS_SHOWN} of ${total.toLocaleString('en-IN')}: search to narrow`
              : `${value.length} chosen`}
          </span>
          {value.length > 0 && (
            <TextAction tone="muted" onClick={() => onChange([])}>
              Clear
            </TextAction>
          )}
        </div>
      )}
    </div>
  );
}

function ListingRow({
  option,
  checked,
  onToggle,
}: {
  option: ListingOption;
  checked: boolean;
  onToggle: (id: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50">
      <Checkbox id={id} checked={checked} onCheckedChange={() => onToggle(option.id)} />
      <Label htmlFor={id} className="min-w-0 flex-1 cursor-pointer font-normal">
        <span className="block truncate text-sm font-medium text-foreground" title={option.name}>
          {option.name}
        </span>
        {option.filedUnder && (
          <span className="block truncate text-xs text-muted-foreground">{option.filedUnder}</span>
        )}
      </Label>
    </div>
  );
}

function ListingsSkeleton() {
  return (
    <div role="status" aria-label="Loading listings" className="space-y-3 px-3 py-2">
      {['w-40', 'w-52', 'w-36'].map((width) => (
        <div key={width} className="flex items-center gap-3">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className={cn('h-3', width)} />
        </div>
      ))}
    </div>
  );
}
