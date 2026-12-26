/** What the specs of track 40 share: auctions the seed has no recipe for, and the browse grid. */
import {
  addPolicy,
  filesOfListing,
  getAuction,
  isKind,
  publishAuction,
  reschedule,
  setOfferRules,
  setSchedule,
  updateAuction,
  uploadFile,
  type AuctionChange,
  type OfferRulesInput,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ONE_DOT_PNG } from './support/pictures';
import type { Seed, SeededAuction } from './support/seed';
import { statusOfSeeded } from './support/seed/auctions';
import type { ApiSession } from './support/session';

/** The bytes of a picture given as a `data:` address. */
function bytesOf(dataAddress: string): Buffer {
  return Buffer.from(dataAddress.slice(dataAddress.indexOf(',') + 1), 'base64');
}

/** The listing an auction of the seed offers: the one item of its unit. */
export async function listingIdOf(viewer: ApiSession, auctionId: string): Promise<string> {
  const { data } = await getAuction(viewer.api, auctionId, ['unit']);
  const item = (data.unit as { item?: { id?: string } } | null | undefined)?.item;
  if (!item?.id) throw new Error(`The auction ${auctionId} names no listing.`);
  return item.id;
}

export interface PublishedWith {
  /** The picture uploaded for the auction's listing, as bytes. Left out: a picture of one dot. */
  picture?: Buffer | false;
  /** What is changed of the seed's auction before it is published: a direction, a currency. */
  change?: AuctionChange;
}

/**
 * A published auction of the seed with what its recipe leaves out. A listing takes a picture and
 * an auction a change only until the auction is published, so both are done to a scheduled one.
 */
export async function publishedAuctionWith(
  seed: Seed,
  seededAdministrator: ApiSession,
  { picture, change }: PublishedWith,
): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');

  if (picture !== false) {
    const listingId = await listingIdOf(auctioneer, scheduled.id);
    const bytes = picture ?? bytesOf(ONE_DOT_PNG);
    await uploadFile(
      seededAdministrator.api,
      filesOfListing(listingId),
      new File([new Uint8Array(bytes)], 'front.png', { type: 'image/png' }),
    );
  }
  if (change) {
    const { etag } = await getAuction(auctioneer.api, scheduled.id, []);
    await updateAuction(auctioneer.api, scheduled.id, change, etag);
  }

  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_START' });
  return { ...scheduled, status: 'PUBLISHED' };
}

/** A clock that ends at its first acceptance: from the opening price down 100 every ten seconds. */
export const FALLING_CLOCK: OfferRulesInput = {
  protocol: {
    mechanism: 'CLOCKED',
    format: 'FIRST_ACCEPTANCE',
    onThreshold: 'HOLD',
    participantVisibility: 'HIDDEN',
    offerVisibility: 'RANK',
  },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Clock',
    policies: [
      {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 1',
        order: 1,
        windowDuration: 'PT0S',
        basis: 'AMOUNT_BASED',
        value: 100,
        duration: 'PT10S',
        thresholdPrice: 9000,
      },
    ],
  },
};

/** Sealed offers, opened together at the close. */
export const SEALED_OFFERS: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', participantVisibility: 'HIDDEN', offerVisibility: 'RANK' },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};

const STARTS_IN_MS = 8_000;
const LOOK_AGAIN_AFTER_MS = 1_000;
const GIVE_UP_AFTER_MS = 40_000;

async function untilLive(auctioneer: ApiSession, auctionId: string): Promise<void> {
  const giveUpAt = Date.now() + GIVE_UP_AFTER_MS;
  while ((await statusOfSeeded(auctioneer, auctionId)) !== 'LIVE') {
    if (Date.now() > giveUpAt) throw new Error(`The auction ${auctionId} did not become live.`);
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
  }
}

const startsSoon = (): string => new Date(Date.now() + STARTS_IN_MS).toISOString();

/**
 * A LIVE auction that people can enter until its close: the auctioneer chose so at publishing.
 * The seed's own live auction closes its entry at the start. It takes open offers for an hour and
 * asks one step before it, the terms; nobody has joined it.
 */
export async function liveAuctionStillOpen(seed: Seed): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const { etag } = await getAuction(auctioneer.api, scheduled.id, []);
  await reschedule(auctioneer.api, scheduled.id, { startTime: startsSoon() }, etag);
  await publishAuction(auctioneer.api, scheduled.id, { type: 'AT_CLOSE' });
  await untilLive(auctioneer, scheduled.id);
  return { ...scheduled, status: 'LIVE' };
}

/**
 * A LIVE auction with offer rules the seed has no recipe for: a clock, sealed offers. It runs for
 * five minutes, asks no step, and nobody has joined it.
 */
export async function liveAuctionWith(seed: Seed, rules: OfferRulesInput): Promise<SeededAuction> {
  const { session: auctioneer } = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  // Each change answers a new version of the auction, which the next one sends.
  const version = async () => (await getAuction(auctioneer.api, draft.id, [])).etag;

  await setOfferRules(auctioneer.api, draft.id, rules, await version());
  // Sealed offers can tie, and the backend publishes no such auction without a rule for a tie.
  if (rules.protocol.mechanism === 'SEALED') {
    await addPolicy(auctioneer.api, draft.id, {
      type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
      name: 'Earliest offer wins a tie',
    });
  }
  await setSchedule(
    auctioneer.api,
    draft.id,
    { startTime: startsSoon(), endMode: 'DURATION', offerDuration: 'PT5M' },
    await version(),
  );
  await publishAuction(auctioneer.api, draft.id, { type: 'AT_CLOSE' });
  await untilLive(auctioneer, draft.id);
  return { ...draft, status: 'LIVE' };
}

/**
 * Places the lowest open offer the participant may place now, and answers its price. The seed
 * does the same for its own auctions and keeps it to itself (shared change 9 of the track file).
 */
export async function placeLowestOffer(
  participant: ApiSession,
  auctionId: string,
): Promise<number> {
  const path = { id: auctionId };
  const { data: options } = await participant.api.GET(
    '/api/v1/auctions/{id}/participants/me/offer-options',
    { params: { path } },
  );
  if (!options || !isKind(options, 'OPEN') || !options.options) {
    throw new Error(`The auction ${auctionId} does not take open offers now.`);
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
  return price;
}

/**
 * Joins a public auction, as a participant does with "Join auction". Answers the id of the
 * participant's new record, which the auctioneer's calls on a participant name.
 */
export async function join(participant: ApiSession, auctionId: string): Promise<string> {
  const { data } = await participant.api.POST('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (!data?.id) throw new Error(`Joining the auction ${auctionId} answered no participant.`);
  return data.id;
}

/** The browse grid of the home page. */
export const browseGrid = (page: Page): Locator => page.locator('#auctions');

/** Searches the grid for an auction by its title, which no other auction has. */
export async function searchGridFor(page: Page, title: string): Promise<void> {
  await browseGrid(page).getByRole('searchbox', { name: 'Search auctions' }).fill(title);
}

/** The card of an auction in the grid. */
export const cardOf = (page: Page, title: string): Locator =>
  browseGrid(page).locator('[data-slot="auction-card"]').filter({ hasText: title });

/** The auction page of a participant or a visitor. */
export const auctionPagePath = (auctionId: string): string => `/auctions/${auctionId}`;

/** The panel of the auction page: `data-state` names what the auction is to the viewer. */
export const actionPanel = (page: Page): Locator =>
  page.locator('[data-slot="auction-action-panel"]');

/** The price block of the panel: `data-kind` names which price it shows. */
export const panelPrice = (page: Page): Locator => page.locator('[data-slot="panel-price"]');

/** What the page says when the backend does not show the auction to the viewer. */
export const auctionGone = (page: Page): Locator => page.locator('[data-slot="auction-gone"]');

/** The rows of the steps section of the auction page. */
export const stepRows = (page: Page): Locator => page.locator('[data-slot="auction-step"]');

/** Completes the one step of a seeded auction, the terms: the participant may then make offers. */
export async function acceptTerms(participant: ApiSession, auctionId: string): Promise<void> {
  const path = { id: auctionId };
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

/** The auctioneer tells a user about a public auction: a notice, which is no participation. */
export async function tellAbout(
  auctioneer: ApiSession,
  auctionId: string,
  username: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/invitations', {
    params: { path: { id: auctionId } },
    body: { loginName: username, forceReInvite: false },
  });
}

/** The auctioneer takes someone who takes part out of the auction, for good. */
export async function revoke(
  auctioneer: ApiSession,
  auctionId: string,
  participantId: string,
  reason: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/participants/{participantId}/revoke', {
    params: { path: { id: auctionId, participantId } },
    body: { comments: reason },
  });
}

export async function cancelAuction(
  auctioneer: ApiSession,
  auctionId: string,
  reason: string,
): Promise<void> {
  await auctioneer.api.POST('/api/v1/auctions/{id}/cancel', {
    params: { path: { id: auctionId } },
    body: { reason },
  });
}
