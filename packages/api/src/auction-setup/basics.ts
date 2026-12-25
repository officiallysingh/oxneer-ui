/**
 * What the Basics screen holds of an auction: its title and texts, direction and access, the
 * settings, the tags, the unit, and (sent whole) how offers are made.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';

/** What changes of an auction: only what is sent. A list (tags, sub-categories) is sent whole. */
export type AuctionChange = Schemas['AuctionUpdationRQ'];

/**
 * Changes an auction that is still being set up. `ifMatch` is the version the screen was filled
 * from: a setup changed since is refused (`resource-changed`), and so is the change of an auction
 * that is published (`auction-setup-frozen`). The answer carries the version the next change sends.
 */
export async function updateAuction(
  api: Api,
  auctionId: string,
  change: AuctionChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/auctions/{id}', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}
