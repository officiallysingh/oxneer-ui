/**
 * What the close of an auction produced (auctioneer.md, "After the close: the result"). The view
 * reads the settlements from it: each winner's steps with the time each is due and whether it
 * was missed.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

export type AuctionResult = Schemas['AuctionResult'];
/** The steps one award opened for its winner. */
export type AwardSettlement = Schemas['AwardSettlement'];
/**
 * One step of a winner. `dueAt` is its deadline as an instant. `missed` is the backend's word
 * that a mandatory step is past its deadline and still the winner's to do while the auction is
 * awarded: never worked out from `dueAt` and a device's clock.
 */
export type SettlementStep = Schemas['SettlementStep'];

/**
 * The result of an auction from its close on. Needs `auctions.basic.read` and
 * `auctions.offers.read`. A cancelled auction and one that has not closed have none (409).
 */
export async function getAuctionResult(api: Api, auctionId: string): Promise<AuctionResult> {
  const answer = await api.GET('/api/v1/auctions/{id}/result', {
    params: { path: { id: auctionId } },
  });
  return dataOf(answer);
}
