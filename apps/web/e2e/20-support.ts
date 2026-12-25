/** What the specs of track 20 share: the list with one auction in it, and auctions the seed has no recipe for. */
import { getAuction, nameOf, type AuctionStatusName } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import type { Seed, SeededAuction } from './support/seed';
import type { ApiSession } from './support/session';

export const AUCTIONS = `${ROUTES.admin}/auctions`;

/** The tab of the list an auction of each status is under. */
type Tab = 'draft' | 'upcoming' | 'live' | 'closed' | 'awarded' | 'ended';

/** Opens the list with only this auction in it: its title is searched for. */
export async function findInList(page: Page, title: string, tab: Tab): Promise<Locator> {
  await page.goto(`${AUCTIONS}?${new URLSearchParams({ phrases: title, status: tab })}`);
  const row = page.getByRole('row').filter({ hasText: title });
  await row.waitFor();
  return row;
}

/** Opens the "⋮" menu of the auction's row. */
export async function openMenuOf(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: `More actions for ${title}` }).click();
  await page.getByRole('menu').waitFor();
}

export async function statusOf(viewer: ApiSession, auctionId: string): Promise<AuctionStatusName> {
  const { data } = await getAuction(viewer.api, auctionId, []);
  return nameOf(data.status.type);
}

const fromNow = (milliseconds: number) =>
  new Date(Date.now() + milliseconds).toISOString().replace('Z', '+00:00');

/**
 * A scheduled auction whose one mandatory step is due ten minutes before the start. Nobody who
 * enters after the start could do it, so publishing it has no question to ask
 * (`entryCloseRequired: false`). The seed's own auctions have a step without a deadline, and ask.
 */
export async function scheduledAuctionThatAsksNothing(seed: Seed): Promise<SeededAuction> {
  const auctioneer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const path = { id: draft.id };
  const version = async () => (await getAuction(auctioneer.api, draft.id, [])).etag;

  await auctioneer.api.POST('/api/v1/auctions/{id}/offer-rules', {
    params: { path, header: { 'If-Match': await version() } },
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
  await auctioneer.api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path },
    body: {
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and Conditions',
          mandatory: true,
          tncText: 'Offer only what you will pay.',
          deadline: 'PT10M',
        },
      ],
      reminderLeads: ['PT1S'],
    },
  });
  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path, header: { 'If-Match': await version() } },
    body: { startTime: fromNow(60 * 60_000), endMode: 'DURATION', offerDuration: 'PT1H' },
  });
  return { ...draft, status: 'SCHEDULED' };
}

/**
 * A scheduled auction with no offer rules: a schedule is all that makes a draft "Scheduled", so
 * its setup is not complete and it cannot be published.
 */
export async function scheduledAuctionWithoutOfferRules(seed: Seed): Promise<SeededAuction> {
  const auctioneer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const { etag } = await getAuction(auctioneer.api, draft.id, []);

  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: draft.id }, header: { 'If-Match': etag } },
    body: { startTime: fromNow(60 * 60_000), endMode: 'DURATION', offerDuration: 'PT1H' },
  });
  return { ...draft, status: 'SCHEDULED' };
}

/** The listing an auction of the seed sells: the one item of its unit. */
export async function listingOf(
  viewer: ApiSession,
  auction: SeededAuction,
): Promise<{ id: string; name: string }> {
  const { data } = await getAuction(viewer.api, auction.id, ['unit']);
  const item = (data.unit as { item?: { id?: string; name?: string } } | null | undefined)?.item;
  if (!item?.id || !item.name) throw new Error(`The auction ${auction.id} names no listing.`);
  return { id: item.id, name: item.name };
}
