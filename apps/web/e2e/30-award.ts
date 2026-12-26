/**
 * An awarded auction for track 30's journeys, made through the API: its winner owes one payment
 * outside the platform, within a deadline a test can wait for, and a missed deadline waits for
 * the auctioneer's decision. The seed's own awarded auction gives the winner 72 hours.
 */
import {
  getAuction,
  listAuctionSteps,
  listParticipants,
  nameOf,
  publishAuction,
  reschedule,
} from '@oxneer/api';

import { acceptTerms, joinAuction } from './30-people';
import { placeLowestOffer } from './30-running';
import type { Seed, SeededAuction, SeededUser } from './support/seed';
import { statusOfSeeded } from './support/seed/auctions';
import type { ApiSession } from './support/session';

/** Enough to publish and let the bidder join before the start. */
const STARTS_IN_MS = 10_000;
/** Long enough for one offer. */
const TAKES_OFFERS_FOR = 'PT10S';
const LOOK_AGAIN_AFTER_MS = 1_000;
const WAIT_FOR_A_STATUS_MS = 90_000;

export const WINNERS_STEP_NAME = 'Winning amount';

export interface AwardedAuction {
  /** AWARDED when answered. */
  auction: SeededAuction;
  auctioneer: SeededUser;
  winner: SeededUser;
  /** The winner's record in the auction. */
  participantId: string;
  /** The payment the winner owes: mandatory, paid outside the platform. */
  stepId: string;
}

function fromNow(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

async function versionOf(auctioneer: ApiSession, auctionId: string): Promise<string> {
  const { etag } = await getAuction(auctioneer.api, auctionId, []);
  if (!etag) throw new Error(`The auction ${auctionId} was read without a version.`);
  return etag;
}

async function untilStatus(auctioneer: ApiSession, auctionId: string, wanted: string) {
  const giveUpAt = Date.now() + WAIT_FOR_A_STATUS_MS;
  while (Date.now() < giveUpAt) {
    if ((await statusOfSeeded(auctioneer, auctionId)) === wanted) return;
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
  }
  throw new Error(`The auction ${auctionId} did not become ${wanted} in time.`);
}

/**
 * A new auction that ran and was awarded to its one bidder, who owes the whole price within
 * `payWithin` of the award (an ISO duration). A missed deadline waits for the auctioneer.
 */
export async function awardedAuction(seed: Seed, payWithin: string): Promise<AwardedAuction> {
  const [auctioneer, auction, [winner]] = await Promise.all([
    seed.auctioneer(),
    seed.auction('SCHEDULED'),
    seed.participants(),
  ]);
  const { api } = auctioneer.session;

  await api.POST('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: auction.id } },
    body: {
      steps: [
        {
          type: 'POST_AUCTION_PAYMENT_STEP',
          name: WINNERS_STEP_NAME,
          mandatory: true,
          mode: 'OFFLINE',
          deadline: payWithin,
          heads: [
            {
              name: 'Winning amount',
              description: 'The price',
              value: 100,
              type: 'PRICE',
              basis: 'PERCENTAGE_OF_PRICE',
              refundTerms: { unfulfilment: 'REFUNDABLE' },
            },
          ],
        },
      ],
      reminderLeads: ['PT1S'],
      missedDeadlineAction: 'AWAIT_DECISION',
    },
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
  await joinAuction(winner.session, auction.id);
  await acceptTerms(winner.session, auction.id, terms.id);

  await untilStatus(auctioneer.session, auction.id, 'LIVE');
  await placeLowestOffer(winner.session, auction.id);
  await untilStatus(auctioneer.session, auction.id, 'AWARDED');

  const people = await listParticipants(api, auction.id, { size: 50 });
  const record = people.content.find((one) => one.username === winner.username);
  const owed = record?.stepProgress?.find((progress) => progress.awardId);
  if (!record?.id || !owed) throw new Error(`The auction ${auction.id} awarded nobody a step.`);

  return {
    auction: { ...auction, status: 'AWARDED' },
    auctioneer,
    winner,
    participantId: record.id,
    stepId: owed.stepId,
  };
}
