/**
 * What the view of one auction reads from the backend. The keys start with `auctions`, so a
 * change of an auction reads them again with everything else about auctions.
 */
import {
  commitsIn,
  getAuction,
  getSetupSummary,
  listAuditLog,
  listPolicies,
  type AuditedRecord,
} from '@oxneer/api';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { auctionViewInterval } from '@/lib/polling';

/** How many saves a page of the history holds. The backend counts a page in saves, not in changes. */
export const HISTORY_PAGE_SIZE = 20;

export const auctionViewQueries = {
  /** Everything the view reads about this auction. */
  of: (auctionId: string) => ['auctions', 'view', auctionId] as const,
  /**
   * The auction as the header shows it: status, schedule, round, auctioneers. Jobs move the
   * status under the screen (the start, the close, the lapse of an award), so it is read again:
   * fast while it is live or about to start, slowly otherwise, not at all once it has ended.
   * Its unit, rules and steps are frozen at publishing and are not part of this read.
   */
  auction: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'auction'] as const,
      queryFn: async () => (await getAuction(api, auctionId, [])).data,
      refetchInterval: (read) => auctionViewInterval(read.state.data, Date.now()),
    }),
  /**
   * The auction's setup in the platform's words: the setup summary with the evaluation of every
   * rule and step. The tabs "Item and price", "Rules" and "Dates and steps" are written from it.
   * It is read when one of them is opened; publishing freezes the setup, and before that a
   * colleague changes it elsewhere, so each opening reads it anew.
   */
  setup: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'setup'] as const,
      queryFn: () => getSetupSummary(api, auctionId, { withEvaluations: true }),
      staleTime: 0,
    }),
  /** The auction with its unit: what it sells or buys, for the "Item and price" tab. */
  unit: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'unit'] as const,
      queryFn: async () => (await getAuction(api, auctionId, ['unit'])).data,
      staleTime: 0,
    }),
  /** The auction's policies, for the History tab: each has a history of its own. */
  policies: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'policies'] as const,
      queryFn: () => listPolicies(api, auctionId),
      staleTime: 0,
    }),
  /**
   * The history of the auction or of one of its parts, the newest saves first, a page at a time.
   * The backend answers no total: a page with fewer saves than were asked for is the last.
   */
  history: (auctionId: string, record: AuditedRecord, id: string) =>
    infiniteQueryOptions({
      queryKey: ['auctions', 'view', auctionId, 'history', record, id] as const,
      queryFn: ({ pageParam }) =>
        listAuditLog(api, record, id, { page: pageParam, size: HISTORY_PAGE_SIZE }),
      initialPageParam: 0,
      getNextPageParam: (last, pages) =>
        commitsIn(last) < HISTORY_PAGE_SIZE ? undefined : pages.length,
      staleTime: 0,
    }),
};
