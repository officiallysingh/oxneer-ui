/**
 * A sealed auction set up from nothing and published, screen by screen, on the real backend:
 * how an offer is replaced, a schedule without a soft close, a minimum of participants, the tie
 * rule sealed offers need with the award's confirmation, the review and the publishing (brief
 * B1 to B6; setup.md, "The setup, screen by screen"). Nothing of it has a deadline before the
 * start, so publishing asks until when people can enter.
 */
import { getSetupSummary, nameOf, type Auction } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';

import {
  choice,
  createAuctionOnScreen,
  held,
  offerMinutesOf,
  pickNextMonth,
  publishFromReview,
  saveAndOpen,
  seedListingWithStock,
  setLength,
  startField,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';

const typesOf = (auction: Auction): string[] =>
  (auction.policies ?? []).map((one) => (one.type ? nameOf(one.type) : ''));

test('a sealed auction is created, set up on every screen and published', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const viewer = (await seed.auctioneer()).session;
  const phones = await seedListingWithStock(seededAdministrator, 'Phones sold sealed', 1);
  const title = `Sealed from nothing ${uniqueName('auction')}`;
  await browseAs(viewer);

  // 1. Basics.
  const auctionId = await createAuctionOnScreen(page, {
    title,
    listingName: phones.name,
    openingPrice: 30000,
  });

  // 2. Offer rules: sealed offers, each replaced at most twice.
  await choice(page, 'Mechanism', 'Sealed').click();
  await expect(page.getByRole('button', { name: 'Add a rule' })).toHaveCount(0);
  await page.getByLabel('Replacements allowed').fill('2');
  await saveAndOpen(page, 'Schedule and closing');

  // 3. Schedule: sealed offers take no soft close, so the screen offers none.
  await expect(startField(page)).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Soft close' })).toHaveCount(0);
  await pickNextMonth(page, startField(page), 15, 10, 30);
  await page.getByLabel('Hours').fill('4');
  await page.getByLabel('Minutes').fill('0');
  await saveAndOpen(page, 'Participation');

  // 4. Participation: at least three people, or the auction is cancelled.
  await page.getByRole('switch', { name: 'Minimum participants' }).click();
  await page.getByRole('region', { name: 'Minimum participants' }).getByLabel('At least').fill('3');
  await saveAndOpen(page, 'Award');

  // 5. Award: sealed offers can tie; a tie is broken at random, and the auctioneer confirms.
  const winner = page.getByRole('region', { name: 'Winner', exact: true });
  await winner
    .getByRole('radiogroup', { name: 'Tie-breaking' })
    .getByRole('radio', { name: /^Random/ })
    .click();
  await winner.getByRole('switch', { name: 'Award confirmation' }).click();
  await setLength(winner, 'Confirm within', 48);
  await winner.getByRole('radio', { name: 'Award' }).click();
  await saveAndOpen(page, /^Review/);

  // 6. Review: complete, and the platform asks until when people can enter.
  const summary = await getSetupSummary(viewer.api, auctionId);
  expect(summary.publishable).toBe(true);
  expect(summary.entryCloseRequired).toBe(true);
  await publishFromReview(page, title, 'Nobody enters once the auction has started');

  expect(await statusOf(viewer, auctionId)).toBe('PUBLISHED');
  const published = await held(viewer, auctionId);
  expect(nameOf(published.protocol!.mechanism)).toBe('SEALED');
  expect(offerMinutesOf(published)).toBe(240);
  // Exactly these: a sealed auction holds no price rules.
  expect(typesOf(published).sort()).toEqual([
    'AWARD_CONFIRMATION_POLICY',
    'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
    'RANDOM_TIE_BREAKING_POLICY',
    'SEALED_OFFER_POLICY',
    'WINNER_DETERMINATION_POLICY',
  ]);
  expect(nameOf(published.settings!.entryClose!.type)).toBe('AT_START');
});
