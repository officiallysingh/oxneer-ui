/**
 * An auction in the status a test needs. It gets there through the API of the real backend, the
 * way people bring it there: the auctioneer sets it up and publishes it, the two participants
 * join and offer, and the backend's own clock opens and closes it. Nothing is written into the
 * database, so a seeded auction is one the backend itself would have produced.
 *
 * The first four statuses take about a second, LIVE about ten, the others about half a minute.
 */
import { getAuction, isApiProblem, isKind, nameOf } from '@oxneer/api';
import type { AuctionStatusName } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { ApiSession } from '../session';
import { seedListing } from './listings';
import type { SeededUser } from './users';

export const SEEDABLE_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'CANCELLED',
  'LIVE',
  'FAILED',
  'SETTLED',
  'CLOSED',
  'AWARDED',
  'UNFULFILLED',
] as const satisfies readonly AuctionStatusName[];

export type SeedableStatus = (typeof SEEDABLE_STATUSES)[number];

export interface SeededAuction {
  id: string;
  title: string;
  status: SeedableStatus;
}

/** The people of a seeded auction. */
export interface AuctionCast {
  /** Creates the listing: the role of an auctioneer may not. */
  seededAdministrator: ApiSession;
  auctioneer: SeededUser;
  participants: [SeededUser, SeededUser];
}

/** How long the seeded auctions wait and run. A test wants them short, a person looking at screens long. */
export interface SeedTimes {
  /** The start of an auction that is to stay SCHEDULED or PUBLISHED, from now. */
  startsFarAheadMs: number;
  /** How long an auction that is to stay LIVE takes offers. */
  staysLiveFor: string;
}

export const TIMES_IN_TESTS: SeedTimes = { startsFarAheadMs: 60 * 60_000, staysLiveFor: 'PT1H' };

/** The backend of the tests publishes an auction that starts 5 seconds later; 8 leaves room to join. */
const STARTS_SOON_MS = 8_000;
/** Long enough for two offers, short enough for a test. */
const OFFERS_SHORTLY = 'PT15S';
/** Long enough to open a screen on the auction and see it wait, before its start is watched. */
const STARTS_WHILE_WATCHED_MS = 12_000;
const OPENING_PRICE = 10_000;
const LOOK_AGAIN_AFTER_MS = 1_000;
const WAIT_FOR_A_STATUS_MS = 90_000;
/** An auction in one of these never changes again, so waiting for another status is over. */
const FINAL_STATUSES: readonly AuctionStatusName[] = [
  'CANCELLED',
  'FAILED',
  'SETTLED',
  'UNFULFILLED',
];

/** What follows the close of an auction that ran: decided by its post-auction rules. */
type AfterTheClose = 'NOTHING' | 'AWARD_CONFIRMATION' | 'PAYMENT' | 'PAYMENT_MISSED';

interface Recipe {
  startsSoon: boolean;
  /** Whether the two participants offer. With no offer the auction fails. */
  offers: boolean;
  afterTheClose: AfterTheClose;
}

const WAITS: Recipe = { startsSoon: false, offers: false, afterTheClose: 'NOTHING' };
const RUNS: Recipe = { startsSoon: true, offers: true, afterTheClose: 'NOTHING' };

const RECIPES: Record<SeedableStatus, Recipe> = {
  DRAFT: WAITS,
  SCHEDULED: WAITS,
  PUBLISHED: WAITS,
  CANCELLED: WAITS,
  LIVE: { ...RUNS, offers: false },
  FAILED: { ...RUNS, offers: false },
  SETTLED: RUNS,
  CLOSED: { ...RUNS, afterTheClose: 'AWARD_CONFIRMATION' },
  AWARDED: { ...RUNS, afterTheClose: 'PAYMENT' },
  UNFULFILLED: { ...RUNS, afterTheClose: 'PAYMENT_MISSED' },
};

/** An instant as the backend takes it: with an offset, never a `Z`. */
function fromNow(milliseconds: number): string {
  return new Date(Date.now() + milliseconds).toISOString().replace('Z', '+00:00');
}

async function versionOf(auctioneer: ApiSession, auctionId: string): Promise<string> {
  return (await getAuction(auctioneer.api, auctionId, [])).etag;
}

async function statusOf(auctioneer: ApiSession, auctionId: string): Promise<AuctionStatusName> {
  const { data: auction } = await getAuction(auctioneer.api, auctionId, []);
  return nameOf(auction.status.type);
}

/** Waits until the backend's clock has brought the auction there. */
async function untilStatus(
  auctioneer: ApiSession,
  auctionId: string,
  wanted: SeedableStatus,
): Promise<void> {
  const giveUpAt = Date.now() + WAIT_FOR_A_STATUS_MS;
  let status = await statusOf(auctioneer, auctionId);
  while (status !== wanted) {
    if (Date.now() > giveUpAt || FINAL_STATUSES.includes(status)) {
      throw new Error(`The auction ${auctionId} is ${status}; it was to become ${wanted}.`);
    }
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
    status = await statusOf(auctioneer, auctionId);
  }
}

/** A draft: one new listing (an auction reserves the stock of its listing), sold as one unit. */
async function createDraft(
  { seededAdministrator, auctioneer }: AuctionCast,
  status: SeedableStatus,
): Promise<{ id: string; title: string }> {
  const listing = await seedListing(seededAdministrator, `Phone for ${status}`);
  const { data: readListing } = await seededAdministrator.api.GET('/api/v1/listings/{id}', {
    params: { path: { id: listing.id } },
  });
  const subCategoryId = readListing?.subCategory?.id;
  if (!subCategoryId) throw new Error(`The listing ${listing.id} names no sub-category.`);

  // Title and description are unique on the backend.
  const title = `Seeded ${status} ${uniqueName('auction')}`;
  const { data } = await auctioneer.session.api.POST('/api/v1/auctions', {
    body: {
      type: 'SIMPLE',
      title,
      description: `${title}, made by the seed`,
      direction: 'FORWARD',
      accessibility: 'PUBLIC',
      settings: {
        currency: 'INR',
        timeZone: 'Asia/Kolkata',
        roundingMode: 'HALF_UP',
        auctioneers: [auctioneer.username],
      },
      subCategories: [subCategoryId],
      unit: {
        type: 'SINGLE_UNIT',
        name: listing.name,
        openingPrice: OPENING_PRICE,
        item: { id: listing.id, name: listing.name, quantity: 1 },
      },
    },
  });
  if (!data?.id) throw new Error(`The backend answered no id for the auction "${title}".`);
  return { id: data.id, title };
}

/** Open offers that everybody sees, each a step of 100 above the last. */
async function setOfferRules(auctioneer: ApiSession, auctionId: string): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/offer-rules', {
    params: {
      path: { id: auctionId },
      header: { 'If-Match': await versionOf(auctioneer, auctionId) },
    },
    body: {
      protocol: { mechanism: 'OPEN', participantVisibility: 'ALIAS', offerVisibility: 'FULL' },
      priceProgressionPolicy: {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Price progression policy',
        policies: [
          {
            type: 'STEP_BASED_OFFER_PRICE_POLICY',
            name: 'Steps',
            order: 1,
            windowDuration: 'PT0S',
            steps: [1, 2, 5],
            value: 100,
          },
        ],
      },
    },
  });
}

/** One step before the auction: the participant accepts the terms. */
async function setPreAuctionRules(auctioneer: ApiSession, auctionId: string): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path: { id: auctionId } },
    body: {
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and Conditions',
          mandatory: true,
          tncText: 'Offer only what you will pay.',
        },
      ],
      reminderLeads: ['PT1S'],
    },
  });
}

/** What the winner owes after the close: the whole price, paid offline. */
function paymentStep(deadline: string) {
  return {
    type: 'POST_AUCTION_PAYMENT_STEP' as const,
    name: 'Winning amount',
    mandatory: true,
    mode: 'OFFLINE' as const,
    deadline,
    heads: [
      {
        name: 'Winning amount',
        description: 'The price',
        value: 100,
        type: 'PRICE' as const,
        basis: 'PERCENTAGE_OF_PRICE' as const,
        refundTerms: { unfulfilment: 'REFUNDABLE' as const },
      },
    ],
  };
}

/**
 * The rules after the close decide where an auction with offers ends:
 * none: SETTLED at once; an award confirmation: CLOSED until the auctioneer decides; a mandatory
 * payment: AWARDED until it is paid; that payment with a deadline of 3 seconds that ends the
 * auction: UNFULFILLED.
 */
async function setPostAuctionRules(
  auctioneer: ApiSession,
  auctionId: string,
  afterTheClose: AfterTheClose,
): Promise<void> {
  if (afterTheClose === 'NOTHING') return;

  const rules =
    afterTheClose === 'AWARD_CONFIRMATION'
      ? {
          policies: [
            {
              type: 'AWARD_CONFIRMATION_POLICY',
              name: 'Award confirmation',
              confirmWithin: 'PT1H',
              onLapse: 'FAIL',
            } as const,
          ],
        }
      : {
          steps: [paymentStep(afterTheClose === 'PAYMENT_MISSED' ? 'PT3S' : 'PT72H')],
          reminderLeads: ['PT1S'],
          missedDeadlineAction:
            afterTheClose === 'PAYMENT_MISSED'
              ? ('END_AUCTION' as const)
              : ('AWAIT_DECISION' as const),
        };

  await auctioneer.api.POST('/api/v1/auctions/{id}/post-auction-rules', {
    params: { path: { id: auctionId } },
    body: rules,
  });
}

async function schedule(
  auctioneer: ApiSession,
  auctionId: string,
  startsInMs: number,
  offerDuration: string,
): Promise<void> {
  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: {
      path: { id: auctionId },
      header: { 'If-Match': await versionOf(auctioneer, auctionId) },
    },
    body: { startTime: fromNow(startsInMs), endMode: 'DURATION', offerDuration },
  });
}

/** Published, with the entry open until the start. */
async function publish(auctioneer: ApiSession, auctionId: string): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/publish', {
    params: { path: { id: auctionId } },
    body: { entryClose: { type: 'AT_START' } },
  });
}

async function cancel(auctioneer: ApiSession, auctionId: string): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/cancel', {
    params: { path: { id: auctionId } },
    body: { reason: 'Seeded as cancelled' },
  });
}

/** Joins the auction and completes its one step, the terms. */
async function join(participant: ApiSession, auctionId: string): Promise<void> {
  const path = { id: auctionId };
  await participant.api.POST('/api/v1/auctions/{id}/participants/me', { params: { path } });

  const { data: auction } = await participant.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path },
  });
  const termsStepId = auction?.workflow?.[0]?.id;
  if (!termsStepId) throw new Error(`The auction ${auctionId} shows the participant no step.`);

  await participant.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path },
    body: { id: termsStepId, type: 'TNC_FORM_STEP' },
  });
}

/**
 * Places the lowest offer the participant may place now. An open offer names the round and the
 * price rule the participant saw, so two offers at the same moment cannot both take one price.
 */
async function offer(participant: ApiSession, auctionId: string): Promise<void> {
  const path = { id: auctionId };
  const { data: options } = await participant.api.GET(
    '/api/v1/auctions/{id}/participants/me/offer-options',
    { params: { path } },
  );
  if (!options || !isKind(options, 'OPEN') || !options.options) {
    throw new Error(`The auction ${auctionId} does not take open offers now.`);
  }
  const prices = isKind(options.options, 'DISCRETE') ? options.options.prices : null;
  const lowestPrice = prices?.[0]?.price;
  if (typeof lowestPrice !== 'number') {
    throw new Error(`The auction ${auctionId} offers the participant no price.`);
  }

  await participant.api.POST('/api/v1/auctions/{id}/offers', {
    params: { path },
    body: {
      type: 'ATOMIC_UNIT_OFFER',
      price: lowestPrice,
      roundVersion: options.roundVersion ?? undefined,
      priceRulePolicyId: options.priceRulePolicyId ?? undefined,
    },
  });
}

interface Setup {
  afterTheClose: AfterTheClose;
  startsInMs: number;
  takesOffersFor: string;
}

/** The rules and the schedule: all a draft needs to be published. */
async function setUp(auctioneer: ApiSession, auctionId: string, setup: Setup): Promise<void> {
  await setOfferRules(auctioneer, auctionId);
  await setPreAuctionRules(auctioneer, auctionId);
  await setPostAuctionRules(auctioneer, auctionId, setup.afterTheClose);
  await schedule(auctioneer, auctionId, setup.startsInMs, setup.takesOffersFor);
}

/** Takes the auction as far as people take it; the backend's clock does the rest. */
async function bringTo(
  status: SeedableStatus,
  auctionId: string,
  cast: AuctionCast,
  times: SeedTimes,
): Promise<void> {
  const recipe = RECIPES[status];
  const auctioneer = cast.auctioneer.session;
  const [first, second] = cast.participants;
  if (status === 'DRAFT') return;

  await setUp(auctioneer, auctionId, {
    afterTheClose: recipe.afterTheClose,
    startsInMs: recipe.startsSoon ? STARTS_SOON_MS : times.startsFarAheadMs,
    takesOffersFor: status === 'LIVE' || !recipe.startsSoon ? times.staysLiveFor : OFFERS_SHORTLY,
  });
  if (status === 'SCHEDULED') return;

  await publish(auctioneer, auctionId);
  if (status === 'PUBLISHED') return;

  if (status === 'CANCELLED') {
    await cancel(auctioneer, auctionId);
    return;
  }

  // The entry closes at the start, so both join before it. One after the other: the same two
  // people join every auction of a seed, and the offers below are placed in this order too.
  await join(first.session, auctionId);
  await join(second.session, auctionId);
  await untilStatus(auctioneer, auctionId, 'LIVE');
  if (!recipe.offers) return;

  await offer(first.session, auctionId);
  await offer(second.session, auctionId);
}

/** A new auction in that status. It answers once the backend itself says the auction is there. */
export async function seedAuction(
  cast: AuctionCast,
  status: SeedableStatus,
  times: SeedTimes = TIMES_IN_TESTS,
): Promise<SeededAuction> {
  const draft = await createDraft(cast, status);
  await bringTo(status, draft.id, cast, times);
  await untilStatus(cast.auctioneer.session, draft.id, status);
  return { ...draft, status };
}

/**
 * A PUBLISHED auction that starts in twelve seconds, takes offers for fifteen and gets none. The
 * backend's clock makes it LIVE and then FAILED: for a test that watches a screen follow it.
 * It answers at once, while the auction still waits for its start.
 */
export async function seedAuctionAboutToRun(cast: AuctionCast): Promise<SeededAuction> {
  const auctioneer = cast.auctioneer.session;
  const draft = await createDraft(cast, 'PUBLISHED');
  await setUp(auctioneer, draft.id, {
    afterTheClose: 'NOTHING',
    startsInMs: STARTS_WHILE_WATCHED_MS,
    takesOffersFor: OFFERS_SHORTLY,
  });
  await publish(auctioneer, draft.id);
  // The entry closes at the start, so both join before it, as for every seeded auction that runs.
  for (const participant of cast.participants) await join(participant.session, draft.id);
  return { ...draft, status: 'PUBLISHED' };
}

/** The status the auction has now, as its auctioneer reads it; nothing when it is gone. */
export async function statusOfSeeded(
  auctioneer: ApiSession,
  auctionId: string,
): Promise<AuctionStatusName | undefined> {
  try {
    return await statusOf(auctioneer, auctionId);
  } catch (problem) {
    if (isApiProblem(problem) && problem.status === 404) return undefined;
    throw problem;
  }
}
