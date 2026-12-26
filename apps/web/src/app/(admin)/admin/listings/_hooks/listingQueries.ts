/** What the screens of listings read from the backend. Every key starts with `listings`. */
import { getListing, getListingThumbnail, listListings, type ListingQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';

import { readAgain } from '@/app/(admin)/admin/master/_hooks/readAgain';
import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

export const listingQueries = {
  /** Everything read about listings: what a change of one invalidates. */
  all: ['listings'] as const,
  /**
   * One page. Read again every 30 seconds: auctions take and give back stock, and other
   * administrators change listings.
   */
  list: (query: ListingQuery) =>
    queryOptions({
      queryKey: ['listings', 'list', query] as const,
      queryFn: () => listListings(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
  /** How many listings a query finds, for a tab. */
  count: (query: ListingQuery) =>
    queryOptions({
      queryKey: ['listings', 'count', query] as const,
      queryFn: async () => (await listListings(api, query)).page.totalRecords,
      refetchInterval: POLL.adminList,
    }),
  /** One listing with its catalogue values and its version. */
  detail: (id: string) =>
    queryOptions({
      queryKey: ['listings', 'detail', id] as const,
      queryFn: () => getListing(api, id),
    }),
  /**
   * The picture that stands for the listing, without its content: the chosen thumbnail, else the
   * first picture uploaded. Null without a picture. The files themselves are read at their own
   * place (`fileQueries.list(filesOfListing(id))`).
   */
  thumbnail: (id: string) =>
    queryOptions({
      queryKey: ['listings', 'thumbnail', id] as const,
      queryFn: () => getListingThumbnail(api, id),
    }),
};

/** Reads everything about listings again, after a change or when the person asks for it. */
export function readListingsAgain(queryClient: QueryClient): Promise<void> {
  return readAgain(queryClient, listingQueries.all);
}
