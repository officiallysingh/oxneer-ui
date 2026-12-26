/**
 * An auction with a history worth reading: renamed, given a soft close, its terms rewritten,
 * published and cancelled, each a change of its own in the audit log.
 */
import {
  addPolicy,
  cancelAuction,
  changeStep,
  getAuction,
  listAuctionSteps,
  nameOf,
  publishAuction,
  updateAuction,
} from '@oxneer/api';

import type { Seed, SeededAuction, SeededUser } from './support/seed';

export const RENAMED_TO = 'Renamed for the history';
export const NEW_TERMS = 'Offer only what you will pay, and pay within three days.';
export const CANCELLED_BECAUSE = 'The listed item is no longer available';

export interface AuctionWithHistory {
  /** CANCELLED when answered. Its title is `RENAMED_TO` with the seed's own ending. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  /** The terms step, whose text was changed once. */
  termsStepId: string;
  /** The soft close policy that was added. */
  softCloseId: string;
  unitId: string;
}

export async function auctionWithHistory(seed: Seed): Promise<AuctionWithHistory> {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seed.auction('SCHEDULED')]);
  const { api } = auctioneer.session;
  const version = async () => {
    const { etag } = await getAuction(api, auction.id, []);
    if (!etag) throw new Error(`The auction ${auction.id} was read without a version.`);
    return etag;
  };
  // The seed's titles end with a mark of their own, which keeps this one unique too.
  const title = `${RENAMED_TO} ${auction.title.split('.').pop()}`;

  await updateAuction(api, auction.id, { title }, await version());
  const softClose = await addPolicy(api, auction.id, {
    type: 'SOFT_CLOSE_POLICY',
    duration: 'PT5M',
    limit: 3,
    reference: 'FROM_AUCTION_END_TIME',
  });
  const terms = (await listAuctionSteps(api, auction.id)).find(
    (step) => nameOf(step.type) === 'TNC_FORM_STEP',
  );
  if (!terms?.id || !softClose.id) throw new Error(`The auction ${auction.id} lacks its parts.`);
  await changeStep(
    api,
    auction.id,
    terms.id,
    { type: 'TNC_FORM_STEP', name: terms.name, mandatory: true, tncText: NEW_TERMS },
    await version(),
  );
  await publishAuction(api, auction.id, { type: 'AT_START' });
  await cancelAuction(api, auction.id, CANCELLED_BECAUSE);

  const { data } = await getAuction(api, auction.id, ['unit']);
  if (!data.unit?.id) throw new Error(`The auction ${auction.id} names no unit.`);
  return {
    auction: { ...auction, title, status: 'CANCELLED' },
    auctioneer,
    termsStepId: terms.id,
    softCloseId: softClose.id,
    unitId: data.unit.id,
  };
}
