/** What the auction screens read from the backend. Every key starts with `auctions`. */
import {
  listAuctions,
  listAuctionsNeedingAttention,
  type AuctionQuery,
  type AuctionStatusName,
} from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { auctionListInterval, POLL } from '@/lib/polling';

export const auctionQueries = {
  /** Everything read about auctions: what a change of an auction invalidates. */
  all: ['auctions'] as const,
  /**
   * One page of the list. Jobs move the status of an auction under the screen, so the page is
   * read again: fast while one of its auctions is live or about to start, not at all once every
   * one has ended. While another page or filter loads, the rows before stay on the screen.
   */
  list: (query: AuctionQuery) =>
    queryOptions({
      queryKey: ['auctions', 'list', query] as const,
      // The opening price is the unit's, and the list answers the unit only when asked for it.
      queryFn: () => listAuctions(api, query, ['unit']),
      placeholderData: keepPreviousData,
      refetchInterval: (read) => auctionListInterval(read.state.data, Date.now()),
    }),
  /**
   * The auctions something should have happened to by now, or that wait for a decision. Usually
   * none. Jobs and other people settle them, so it is read again like the list.
   */
  attention: () =>
    queryOptions({
      queryKey: ['auctions', 'attention'] as const,
      queryFn: () => listAuctionsNeedingAttention(api),
      refetchInterval: POLL.adminList,
    }),
  /** Every count of the tabs: read again when a row of the list moved to another status. */
  counts: ['auctions', 'count'] as const,
  /** How many auctions have one of these statuses; all of them for none. The backend counts. */
  count: (statuses: readonly AuctionStatusName[]) =>
    queryOptions({
      queryKey: ['auctions', 'count', statuses] as const,
      queryFn: async () => {
        const page = await listAuctions(api, {
          statuses: statuses.length > 0 ? [...statuses] : undefined,
          page: 0,
          size: 1,
        });
        return page.page.totalRecords;
      },
      refetchInterval: POLL.adminList,
    }),
};
