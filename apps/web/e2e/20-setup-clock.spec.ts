/**
 * A clock auction set up from nothing and published, screen by screen, on the real backend, in
 * both formats (brief B1 to B6; setup.md, "The setup, screen by screen"). A first acceptance
 * clock asks until when people can enter; a last remaining clock needs a tie rule, and asks
 * nothing, because nobody enters it once it runs.
 */
import { getSetupSummary, nameOf, type Auction } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import {
  choice,
  createAuctionOnScreen,
  held,
  offerMinutesOf,
  pickNextMonth,
  publishFromReview,
  saveAndOpen,
  seedListingWithStock,
  startField,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';

const rule = (page: Page, number: number): Locator =>
  page.getByRole('group', { name: `Rule ${number}`, exact: true });

const typesOf = (auction: Auction): string[] =>
  (auction.policies ?? []).map((one) => (one.type ? nameOf(one.type) : ''));

/** The clock as the backend holds it: "CLOCKED FIRST_ACCEPTANCE". */
function clockOf(auction: Auction): string {
  const protocol = auction.protocol as
    { mechanism: Record<string, string>; format?: Record<string, string> } | undefined;
  if (!protocol) return '';
  return `${nameOf(protocol.mechanism)} ${protocol.format ? nameOf(protocol.format) : ''}`;
}

/** A start next month and two hours of offers, saved on the Schedule screen. */
async function scheduleOnScreen(page: Page) {
  await pickNextMonth(page, startField(page), 15, 10, 30);
  await page.getByLabel('Hours').fill('2');
  await page.getByLabel('Minutes').fill('0');
  await saveAndOpen(page, 'Participation');
}

test('a first acceptance clock is created, set up on every screen and published with the answer to who can still enter', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const viewer = (await seed.auctioneer()).session;
  const phones = await seedListingWithStock(seededAdministrator, 'Phones on a falling clock', 1);
  const title = `Falling clock from nothing ${uniqueName('auction')}`;
  await browseAs(viewer);

  // 1. Basics.
  const auctionId = await createAuctionOnScreen(page, {
    title,
    listingName: phones.name,
    openingPrice: 12000,
  });

  // 2. Offer rules: the price falls by 500 to a floor of 8,000, and closes there.
  await choice(page, 'Mechanism', 'Clocked').click();
  await expect(choice(page, 'Clock format', 'First acceptance')).toBeChecked();
  await choice(page, 'At the floor', 'Close').click();
  await rule(page, 1).getByLabel('Drops by').fill('500');
  await rule(page, 1).getByLabel('Floor price').fill('8000');
  await saveAndOpen(page, 'Schedule and closing');

  // 3. Schedule. 4. Participation: nobody is asked for anything. 5. Award: the first to accept wins.
  await scheduleOnScreen(page);
  await saveAndOpen(page, 'Award');
  await saveAndOpen(page, /^Review/);

  // 6. Review: complete, and the platform asks until when people can enter.
  const summary = await getSetupSummary(viewer.api, auctionId);
  expect(summary.publishable).toBe(true);
  expect(summary.entryCloseRequired).toBe(true);
  await publishFromReview(page, title, 'People can enter until the scheduled close');

  expect(await statusOf(viewer, auctionId)).toBe('PUBLISHED');
  const published = await held(viewer, auctionId);
  expect(clockOf(published)).toBe('CLOCKED FIRST_ACCEPTANCE');
  expect(offerMinutesOf(published)).toBe(120);
  expect(nameOf(published.settings!.entryClose!.type)).toBe('AT_CLOSE');
});

test('a last remaining clock is created, set up on every screen with its tie rule and published without a question', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const viewer = (await seed.auctioneer()).session;
  const phones = await seedListingWithStock(seededAdministrator, 'Phones on a rising clock', 1);
  const title = `Rising clock from nothing ${uniqueName('auction')}`;
  await browseAs(viewer);

  // 1. Basics.
  const auctionId = await createAuctionOnScreen(page, {
    title,
    listingName: phones.name,
    openingPrice: 10000,
  });

  // 2. Offer rules: the price rises by 500 to a ceiling, and each price is answered in 45 seconds.
  await choice(page, 'Mechanism', 'Clocked').click();
  await choice(page, 'Clock format', 'Last remaining').click();
  await rule(page, 1).getByLabel('Rises by').fill('500');
  await rule(page, 1).getByLabel('Ceiling price').fill('15000');
  await page.getByLabel('Response time, minutes').fill('0');
  await page.getByLabel('Response time, seconds').fill('45');
  await saveAndOpen(page, 'Schedule and closing');

  // 3. Schedule. 4. Participation: nobody is asked for anything.
  await scheduleOnScreen(page);
  await saveAndOpen(page, 'Award');

  // 5. Award: several can stop at one price, so the screen asks how a tie is broken.
  const winner = page.getByRole('region', { name: 'Winner', exact: true });
  await expect(
    page
      .getByRole('region', { name: 'Findings on this screen' })
      .getByText('Offers can tie in this auction: choose how a tie is broken'),
  ).toBeVisible();
  await winner
    .getByRole('radiogroup', { name: 'Tie-breaking' })
    .getByRole('radio', { name: /^Earliest offer wins a tie/ })
    .click();
  await saveAndOpen(page, /^Review/);

  // 6. Review: complete, and nobody enters a last remaining clock once it runs.
  const summary = await getSetupSummary(viewer.api, auctionId);
  expect(summary.publishable).toBe(true);
  expect(summary.entryCloseRequired).toBe(false);
  await publishFromReview(page, title);

  expect(await statusOf(viewer, auctionId)).toBe('PUBLISHED');
  const published = await held(viewer, auctionId);
  expect(clockOf(published)).toBe('CLOCKED LAST_REMAINING');
  expect((published.protocol as { responseTime?: string }).responseTime).toBe('PT45S');
  expect(typesOf(published)).toContain('EARLIEST_OFFER_TIE_BREAKING_POLICY');
});
