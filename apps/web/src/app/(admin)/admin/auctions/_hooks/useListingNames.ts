'use client';

import type { AuctionListing } from '@oxneer/api';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';

import { listingQueries } from './listingQueries';

/** The name of each listing by its id. A listing not read yet, or deleted since, has none. */
export type ListingNames = ReadonlyMap<string, string>;

function namesOf(listings: UseQueryResult<AuctionListing>[]): ListingNames {
  const names = new Map<string, string>();
  for (const { data } of listings) {
    if (data?.id && data.name) names.set(data.id, data.name);
  }
  return names;
}

/** The names of the listings a filter holds only the ids of. */
export function useListingNames(ids: readonly string[]): ListingNames {
  return useQueries({ queries: ids.map((id) => listingQueries.one(id)), combine: namesOf });
}
