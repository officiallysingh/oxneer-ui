/**
 * What the view of one auction reads from the backend. The keys start with `auctions`, so a
 * change of an auction reads them again with everything else about auctions.
 */
import { getAuction } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { auctionViewInterval } from '@/lib/polling';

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
};
