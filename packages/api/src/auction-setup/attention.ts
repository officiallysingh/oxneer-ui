/**
 * Moving on an auction the platform should have moved by itself. The list of such auctions is
 * read with `listAuctionsNeedingAttention` (`../auctions`).
 */
import type { Api } from '../client';
import { written, type Written } from '../versioned';

/**
 * Does what should have happened by itself: starts the auction, closes it, lets its award lapse
 * or ends it for a missed step. What it did is read from the auction afterwards, not from the
 * answer. Refused with `auction-not-overdue` when nothing is due any more.
 */
export async function runOverdueAuction(api: Api, auctionId: string): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/run-overdue', {
    params: { path: { id: auctionId } },
  });
  return written(answer);
}
