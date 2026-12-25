'use client';

import { searchAuctionListings, type AuctionListing } from '@oxneer/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { api } from '@/lib/api';

/** Everything read about listings for an auction's unit: read again after every save of an auction. */
export const UNIT_LISTINGS_KEY = ['auctions', 'unit-listings'] as const;

/** How many listings the search lists at once: the rest is found by typing. */
const LISTINGS_SHOWN = 16;
const NONE: AuctionListing[] = [];

export interface ListingSearch {
  /** The listings with free stock that match what was typed, by name. */
  listings: AuctionListing[];
  /** How many match in all. */
  total: number;
  isSearching: boolean;
  /** The search failed. */
  problem: unknown;
  readAgain: () => void;
}

/**
 * The listings a unit can still take from, searched as the person types. Only those with free
 * stock: a unit reserves its quantity in a forward and in a reverse auction alike.
 */
export function useListingSearch(typed: string, enabled = true): ListingSearch {
  const settled = useDebouncedValue(typed, 300);
  const phrase = settled.trim();
  const search = useQuery({
    queryKey: [...UNIT_LISTINGS_KEY, 'search', phrase] as const,
    queryFn: () =>
      searchAuctionListings(api, { phrase, size: LISTINGS_SHOWN, withFreeStock: true }),
    // Stock moves with every auction saved: never taken from an earlier read.
    staleTime: 0,
    placeholderData: keepPreviousData,
    enabled,
  });

  return {
    listings: search.data?.content ?? NONE,
    total: search.data?.page.totalRecords ?? 0,
    isSearching: search.isFetching || settled !== typed,
    problem: search.isError ? search.error : null,
    readAgain: () => void search.refetch(),
  };
}
