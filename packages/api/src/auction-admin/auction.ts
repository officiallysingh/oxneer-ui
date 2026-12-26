/**
 * What the view of an auction reads of its setup, beside the auction itself (`getAuction`). The
 * setup is frozen at publishing, so the view reads it once and not with every poll.
 */
import type { Api } from '../client';
import type { Step } from '../types';
import { dataOf } from '../versioned';

/**
 * The steps participants complete before and after the auction, in the order of each phase.
 * Needs `auctions.workflow.read`.
 */
export async function listAuctionSteps(api: Api, auctionId: string): Promise<Step[]> {
  const answer = await api.GET('/api/v1/auctions/{id}/workflow', {
    params: { path: { id: auctionId } },
  });
  return dataOf(answer);
}
