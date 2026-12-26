/**
 * An auction that runs, for track 30's journeys, made through the API: an open auction with a
 * soft close that goes live a few seconds after it is made, so a test can watch a late offer move
 * its close.
 */
import {
  addPolicy,
  getAuction,
  isKind,
  listAuctionSteps,
  nameOf,
  publishAuction,
  reschedule,
} from '@oxneer/api';

import { acceptTerms, joinAuction } from './30-people';
import type { Seed, SeededAuction, SeededUser } from './support/seed';
import type { ApiSession } from './support/session';

/** Enough to publish and let two people join before the start. */
const STARTS_IN_MS = 12_000;
/** The shortest extension the backend takes: an offer this long or less before the close moves it. */
const SOFT_CLOSE = 'PT1M';
/** No longer than the soft close, so every offer of the run is a late one. */
const TAKES_OFFERS_FOR = 'PT1M';
export const MOST_EXTENSIONS = 3;

export interface AuctionWithSoftClose {
  /** PUBLISHED when answered; LIVE twelve seconds after. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  /** Joined, with the terms accepted: may make offers once the auction is live. */
  bidder: SeededUser;
}

function fromNow(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

async function versionOf(auctioneer: ApiSession, auctionId: string): Promise<string> {
  const { etag } = await getAuction(auctioneer.api, auctionId, []);
  if (!etag) throw new Error(`The auction ${auctionId} was read without a version.`);
  return etag;
}

/**
 * A new open auction whose every offer is a late one: it takes offers for a minute and an offer
 * within a minute of the close moves the close by a minute, at most three times.
 */
export async function auctionWithSoftClose(seed: Seed): Promise<AuctionWithSoftClose> {
  const [auctioneer, auction, [bidder]] = await Promise.all([
    seed.auctioneer(),
    seed.auction('SCHEDULED'),
    seed.participants(),
  ]);
  const { api } = auctioneer.session;

  await addPolicy(api, auction.id, {
    type: 'SOFT_CLOSE_POLICY',
    duration: SOFT_CLOSE,
    limit: MOST_EXTENSIONS,
    reference: 'FROM_AUCTION_END_TIME',
  });
  await reschedule(
    api,
    auction.id,
    { startTime: fromNow(STARTS_IN_MS), offerDuration: TAKES_OFFERS_FOR },
    await versionOf(auctioneer.session, auction.id),
  );
  await publishAuction(api, auction.id, { type: 'AT_START' });

  const steps = await listAuctionSteps(api, auction.id);
  const terms = steps.find((step) => nameOf(step.type) === 'TNC_FORM_STEP');
  if (!terms?.id) throw new Error(`The auction ${auction.id} has no terms to accept.`);
  await joinAuction(bidder.session, auction.id);
  await acceptTerms(bidder.session, auction.id, terms.id);

  return { auction: { ...auction, status: 'PUBLISHED' }, auctioneer, bidder };
}

/** Places the lowest offer an open auction takes from the participant now. */
export async function placeLowestOffer(participant: ApiSession, auctionId: string): Promise<void> {
  const path = { id: auctionId };
  const { data: options } = await participant.api.GET(
    '/api/v1/auctions/{id}/participants/me/offer-options',
    { params: { path } },
  );
  if (!options || !isKind(options, 'OPEN') || !options.options) {
    throw new Error(`The auction ${auctionId} takes no open offer now.`);
  }
  const prices = isKind(options.options, 'DISCRETE') ? options.options.prices : null;
  const price = prices?.[0]?.price;
  if (typeof price !== 'number') throw new Error(`The auction ${auctionId} offers no price.`);

  await participant.api.POST('/api/v1/auctions/{id}/offers', {
    params: { path },
    body: {
      type: 'ATOMIC_UNIT_OFFER',
      price,
      roundVersion: options.roundVersion ?? undefined,
      priceRulePolicyId: options.priceRulePolicyId ?? undefined,
    },
  });
}
