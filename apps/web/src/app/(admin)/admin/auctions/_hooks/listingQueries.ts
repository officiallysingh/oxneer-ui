/** The listings the auction screens read: found by name, and named by id. */
import { getAuctionListing, searchAuctionListings } from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

const MINUTE = 60_000;

/** How many listings a search shows. More than these are narrowed by typing, not by scrolling. */
export const LISTINGS_SHOWN = 20;

export const listingQueries = {
  all: ['auction-listings'] as const,
  /** The first listings whose name, description or tag holds the phrase. */
  search: (phrase: string) =>
    queryOptions({
      queryKey: ['auction-listings', 'search', phrase] as const,
      queryFn: () => searchAuctionListings(api, { phrase, size: LISTINGS_SHOWN }),
      // The results of the phrase before stay while the next ones are read.
      placeholderData: keepPreviousData,
      staleTime: MINUTE,
    }),
  /** One listing, for its name. */
  one: (id: string) =>
    queryOptions({
      queryKey: ['auction-listings', 'one', id] as const,
      queryFn: () => getAuctionListing(api, id),
      staleTime: 5 * MINUTE,
    }),
};
