'use client';

import { getAuctionListing } from '@oxneer/api';
import { useQueries } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { UNIT_LISTINGS_KEY } from './useListingSearch';

/** How much of each listing of the unit no auction holds, as read now. */
export interface UnitStock {
  /** The free stock of a listing; undefined while it is read, or when it could not be. */
  freeOf: (listingId: string) => number | undefined;
}

/**
 * The free stock of the listings in the unit, read from each listing: the search's answer is a
 * moment's, and a saved unit names its listings without their stock.
 */
export function useUnitStock(listingIds: string[]): UnitStock {
  const listings = useQueries({
    queries: listingIds.map((id) => ({
      queryKey: [...UNIT_LISTINGS_KEY, 'listing', id] as const,
      queryFn: () => getAuctionListing(api, id),
      staleTime: 0,
    })),
  });

  return {
    freeOf: (listingId) => {
      const listing = listings[listingIds.indexOf(listingId)]?.data;
      return listing?.quantity?.available ?? undefined;
    },
  };
}
