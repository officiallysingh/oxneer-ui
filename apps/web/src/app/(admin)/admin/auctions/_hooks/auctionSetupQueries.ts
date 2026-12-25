/**
 * What the setup of one auction reads from the backend. The keys start with `auctions`, so a
 * change of an auction reads them again with everything else about auctions.
 */
import { getAuction, getSetupSummary } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

export const auctionSetupQueries = {
  /** Everything read about the setup of this auction. */
  of: (auctionId: string) => ['auctions', 'setup', auctionId] as const,
  /**
   * The auction with its unit, rules and steps, and the version of its setup. The wizard reads
   * it again in the background (a job starts the auction, a colleague publishes it), which never
   * moves the version the wizard sends: only its own save and an asked-for reload do.
   */
  auction: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'auction'] as const,
      queryFn: () => getAuction(api, auctionId),
      staleTime: 0,
    }),
  /**
   * What each setup screen holds and what is missing, whether the auction can be published,
   * and whether publishing asks until when people can enter. Never taken from an earlier read:
   * a deadline runs out and a named user loses a permission while nobody touches the setup.
   */
  summary: (auctionId: string) =>
    queryOptions({
      queryKey: ['auctions', 'setup', auctionId, 'summary'] as const,
      queryFn: () => getSetupSummary(api, auctionId),
      staleTime: 0,
    }),
};
