/**
 * An open auction set up from nothing and published, screen by screen, on the real backend:
 * Basics creates it, the offer rules, the schedule with its soft close, the participants' terms,
 * the winner's payment and the review follow, and the publishing freezes it (brief B1 to B6;
 * setup.md, "The setup, screen by screen"). Its terms are due before the start, so publishing
 * has nothing to ask.
 */
import { getSetupSummary, nameOf, type Auction } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import {
  choice,
  createAuctionOnScreen,
  held,
  offerMinutesOf,
  openSetup,
  pickNextMonth,
  publishFromReview,
  railEntry,
  saveAndOpen,
  seedListingWithStock,
  setLength,
  startField,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';

const typesOf = (auction: Auction, key: 'policies' | 'workflow'): string[] =>
  (auction[key] ?? []).map((one) => (one.type ? nameOf(one.type) : ''));

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('an open auction is created, set up on every screen and published', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const phones = await seedListingWithStock(seededAdministrator, 'Phones sold openly', 1);
  const title = `Open from nothing ${uniqueName('auction')}`;
  await browseAs(viewer);

  // 1. Basics: the first save creates the auction, a draft.
  const auctionId = await createAuctionOnScreen(page, {
    title,
    listingName: phones.name,
    openingPrice: 45000,
  });
  expect(await statusOf(viewer, auctionId)).toBe('DRAFT');
  await expect(railEntry(page, 'Offer rules')).toContainText('Not set');

  // 2. Offer rules: open, everyone sees the offers under an alias, one step of 500.
  await expect(choice(page, 'Mechanism', 'Open')).toBeChecked();
  await page.getByLabel('One step').fill('500');
  await saveAndOpen(page, 'Schedule and closing');

  // 3. Schedule: a start next month, three hours of offers, a soft close of two minutes.
  await pickNextMonth(page, startField(page), 15, 10, 30);
  await page.getByLabel('Hours').fill('3');
  await page.getByLabel('Minutes').fill('0');
  const softClose = region(page, 'Soft close');
  await softClose.getByRole('switch', { name: 'Soft close' }).click();
  await softClose.getByLabel('By').fill('2');
  await saveAndOpen(page, 'Participation');
  expect(await statusOf(viewer, auctionId)).toBe('SCHEDULED');

  // 4. Participation: terms to accept a day before the start, with a reminder.
  const before = region(page, 'Steps before the auction');
  await before.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Terms and conditions' }).click();
  const terms = page.getByRole('group', { name: 'New step: Terms and conditions' });
  await terms.locator('[contenteditable="true"]').click();
  await page.keyboard.type('Offers are binding.');
  await setLength(terms, 'Deadline', 24);
  await terms.getByRole('button', { name: 'Add step' }).click();
  await expect(before.getByText('Mandatory · due 24 hours before the start')).toBeVisible();
  await region(page, 'Reminders').getByRole('button', { name: 'Add a reminder' }).click();
  await saveAndOpen(page, 'Award');

  // 5. Award: the highest bid wins; the winner pays within three days, or the auctioneer decides.
  await expect(
    region(page, 'Winner').getByText('The highest bid wins and pays its own price'),
  ).toBeVisible();
  const after = region(page, 'Steps after the award');
  await after.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Payment' }).click();
  const payment = page.getByRole('group', { name: 'New step: Payment' });
  await setLength(payment, 'Deadline', 72);
  await payment.getByRole('button', { name: 'Add step' }).click();
  await expect(after.getByText('Mandatory · due 72 hours after the award')).toBeVisible();
  await region(page, 'When the winner misses a deadline')
    .getByRole('radio', { name: /^I decide\./ })
    .click();
  await region(page, 'Reminders').getByRole('button', { name: 'Add a reminder' }).click();
  await saveAndOpen(page, /^Review/);

  // 6. Review: nothing is missing, and the terms' deadline leaves nothing to ask.
  const summary = await getSetupSummary(viewer.api, auctionId);
  expect(summary.publishable).toBe(true);
  expect(summary.entryCloseRequired).toBe(false);
  await publishFromReview(page, title);
  expect(await statusOf(viewer, auctionId)).toBe('PUBLISHED');

  // What the screens saved is what the backend holds.
  const published = await held(viewer, auctionId);
  expect(published.title).toBe(title);
  expect(nameOf(published.protocol!.mechanism)).toBe('OPEN');
  expect(offerMinutesOf(published)).toBe(180);
  expect(typesOf(published, 'policies')).toEqual(
    expect.arrayContaining([
      'PRICE_PROGRESSION_POLICY',
      'SOFT_CLOSE_POLICY',
      'WINNER_DETERMINATION_POLICY',
    ]),
  );
  expect(typesOf(published, 'workflow').sort()).toEqual([
    'POST_AUCTION_PAYMENT_STEP',
    'TNC_FORM_STEP',
  ]);
  expect(published.settings?.missedDeadlineAction).toBeTruthy();
  expect(nameOf(published.settings!.missedDeadlineAction!)).toBe('AWAIT_DECISION');

  // Published, a screen only shows what was set up.
  await openSetup(page, auctionId, 2);
  await expect(choice(page, 'Mechanism', 'Open')).toBeDisabled();
});
