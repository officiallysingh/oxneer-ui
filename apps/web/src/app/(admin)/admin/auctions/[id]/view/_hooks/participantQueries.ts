/**
 * What the view reads about the participants of an auction. Every key starts with the view's own
 * (`auctionViewQueries.of`), so a change to the auction's people is read again with the view.
 */
import { listAuctionSteps, listParticipants, type ParticipantQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

/**
 * Participants move while the auction does: they accept, submit a step, get revoked. Once the
 * status is final nothing of it changes, and the list is read once.
 */
function intervalWhile(canStillChange: boolean): number | false {
  return canStillChange ? POLL.adminList : false;
}

export const participantQueries = {
  /** Everything read about the auction's participants: what a change to one of them invalidates. */
  all: (auctionId: string) => ['auctions', 'view', auctionId, 'participants'] as const,
  /** One page of the list. While another page or filter loads, the rows before stay on the screen. */
  list: (auctionId: string, query: ParticipantQuery, canStillChange: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'list', query] as const,
      queryFn: () => listParticipants(api, auctionId, query),
      placeholderData: keepPreviousData,
      refetchInterval: intervalWhile(canStillChange),
    }),
  /** How many participants the filters match. The backend counts; one is asked for, not shown. */
  count: (auctionId: string, filters: ParticipantQuery, canStillChange: boolean) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'participants', 'count', filters] as const,
      queryFn: async () => {
        const page = await listParticipants(api, auctionId, { ...filters, page: 0, size: 1 });
        return page.page.totalRecords;
      },
      refetchInterval: intervalWhile(canStillChange),
    }),
  /**
   * The steps of the auction: their names, and which must be done before the start. The setup is
   * frozen at publishing and participants exist only from then on, so it is read once.
   */
  steps: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'view', auctionId, 'steps'] as const,
      queryFn: () => listAuctionSteps(api, auctionId),
      staleTime: Infinity,
    }),
};
