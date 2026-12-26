/** What the specs of track 40 share: auctions the seed has no recipe for, and the browse grid. */
import {
  filesOfListing,
  getAuction,
  publishAuction,
  updateAuction,
  uploadFile,
  type AuctionChange,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ONE_DOT_PNG } from './support/pictures';
import type { Seed, SeededAuction } from './support/seed';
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
