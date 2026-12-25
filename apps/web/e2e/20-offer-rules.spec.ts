/**
 * The setup's second screen on the real backend: the offer rules of an open auction are set by
 * one save, the mechanism and both visibilities inside the protocol with the price rules, and
 * read back; afterwards the protocol is changed as a block. Only full offers show the other
 * participants, so with any other choice the screen offers none (brief B2; setup.md, "Screen 2").
 */
import { getAuction, nameOf, type Auction } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  openSetup,
  pickListing,
  railEntry,
  saveNewAuction,
  seedListingWithStock,
  startNewAuction,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const choices = (page: Page, group: string): Locator =>
  page.getByRole('radiogroup', { name: group });
const choice = (page: Page, group: string, name: string): Locator =>
  choices(page, group).getByRole('radio', { name: new RegExp(`^${name}`) });
const savedRules = (page: Page): Locator =>
  page.getByRole('list', { name: 'Price rules' }).getByRole('listitem');

async function saveAndGoOn(page: Page): Promise<void> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Schedule and closing', level: 2 })).toBeVisible();
}

/** The protocol as the backend holds it, by the names a request sends. */
function protocolOf(auction: Auction) {
  const { protocol } = auction;
  if (!protocol) return null;
  return {
    mechanism: nameOf(protocol.mechanism),
    offerVisibility: nameOf(protocol.offerVisibility),
    participantVisibility: nameOf(protocol.participantVisibility),
  };
}

/** The price rules the backend holds, in their order: kind, amount, length. */
function priceRulesOf(auction: Auction) {
  const progression = (auction.policies ?? []).find(
    (policy) => nameOf(policy.type) === 'PRICE_PROGRESSION_POLICY',
  ) as { policies?: { order: number; type: unknown; value?: number; windowDuration?: string }[] };
  return [...(progression?.policies ?? [])]
    .sort((one, other) => one.order - other.order)
    .map((rule) => ({
      type: nameOf(rule.type as never),
      value: rule.value,
      windowDuration: rule.windowDuration,
    }));
}

interface HeldPriceRule {
  order: number;
  type: Record<string, string>;
  windowDuration?: string;
  value?: number;
  steps?: number[];
  min?: number;
  max?: number;
  jumpGuard?: { min?: number | null; max?: number | null } | null;
}

/** The price rules the backend holds with everything a rule can carry, in their order. */
function wholePriceRulesOf(auction: Auction) {
  const progression = (auction.policies ?? []).find(
    (policy) => nameOf(policy.type) === 'PRICE_PROGRESSION_POLICY',
  ) as { policies?: HeldPriceRule[] } | undefined;
  return [...(progression?.policies ?? [])]
    .sort((one, other) => one.order - other.order)
    .map((rule) => ({
      order: rule.order,
      type: nameOf(rule.type),
      windowDuration: rule.windowDuration,
      amounts: [rule.value, rule.min, rule.max].filter(
        (amount) => amount !== undefined && amount !== null,
      ),
      steps: rule.steps ?? null,
      guard: rule.jumpGuard ? [rule.jumpGuard.min ?? null, rule.jumpGuard.max ?? null] : null,
    }));
}

const rule = (page: Page, number: number): Locator =>
  page.getByRole('group', { name: `Rule ${number}`, exact: true });

async function chooseKind(page: Page, number: number, kind: string): Promise<void> {
  await rule(page, number)
    .getByRole('radiogroup', { name: `Rule ${number} moves the price by` })
    .getByRole('radio', { name: kind })
    .click();
}

async function read(viewer: ApiSession, auctionId: string) {
  const { data, etag } = await getAuction(viewer.api, auctionId);
  return { auction: data, etag };
}

/** A new auction made on the Basics screen; the wizard stands on its Offer rules screen. */
async function newAuctionAtOfferRules(page: Page, listingName: string): Promise<string> {
  await startNewAuction(page, `Offer rules ${uniqueName('auction')}`);
  await pickListing(page, listingName);
  await page.locator('#openingPrice').fill('45000');
  const auctionId = await saveNewAuction(page);
  await expect(choices(page, 'Offer visibility').getByRole('radio')).toHaveCount(4);
  return auctionId;
}

test('the offer rules of an open auction are set by one save and read back; later the protocol changes as a block', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones with offer rules', 2);
  await browseAs(auctioneer.session);
  const auctionId = await newAuctionAtOfferRules(page, phones.name);

  // Not set yet: nothing is saved, the screen offers an open auction with full offers.
  expect(protocolOf((await read(auctioneer.session, auctionId)).auction)).toBeNull();
  await expect(railEntry(page, 'Offer rules')).toContainText('Not set');
  await expect(choice(page, 'Mechanism', 'Open')).toBeChecked();
  await expect(choice(page, 'Offer visibility', 'Full')).toBeChecked();
  await expect(choice(page, 'How the others are shown', 'Alias')).toBeChecked();

  // One save sets the protocol with its price rules.
  await choice(page, 'How the others are shown', 'Public').click();
  await page.getByLabel('One step').fill('500');
  await saveAndGoOn(page);

  const set = await read(auctioneer.session, auctionId);
  expect(protocolOf(set.auction)).toEqual({
    mechanism: 'OPEN',
    offerVisibility: 'FULL',
    participantVisibility: 'PUBLIC',
  });
  expect(priceRulesOf(set.auction)).toEqual([
    { type: 'STEP_BASED_OFFER_PRICE_POLICY', value: 500, windowDuration: 'PT0S' },
  ]);
  await expect(railEntry(page, 'Offer rules')).not.toContainText('Not set');

  // Read back by the screen: the protocol chosen, the rules as they are saved.
  await openSetup(page, auctionId, 2);
  await expect(choice(page, 'Mechanism', 'Open')).toBeChecked();
  await expect(choice(page, 'Offer visibility', 'Full')).toBeChecked();
  await expect(choice(page, 'How the others are shown', 'Public')).toBeChecked();
  await expect(savedRules(page)).toHaveCount(1);
  await expect(savedRules(page).first()).toContainText('500');
  await expect(savedRules(page).first()).toContainText('until the close');
  await expect(page.getByLabel('One step')).toHaveCount(0);

  // Changed later: the protocol alone, whole. The rules stay as they are.
  await choice(page, 'Offer visibility', 'Price').click();
  await saveAndGoOn(page);

  const changed = await read(auctioneer.session, auctionId);
  expect(protocolOf(changed.auction)).toEqual({
    mechanism: 'OPEN',
    offerVisibility: 'PRICE',
    participantVisibility: 'HIDDEN',
  });
  expect(priceRulesOf(changed.auction)).toEqual(priceRulesOf(set.auction));
  expect(changed.etag).not.toBe(set.etag);

  // Nothing changed: the wizard goes on and the auction keeps its version.
  await openSetup(page, auctionId, 2);
  await expect(choice(page, 'Offer visibility', 'Price')).toBeChecked();
  await saveAndGoOn(page);
  expect((await read(auctioneer.session, auctionId)).etag).toBe(changed.etag);
});

test('only full offers show the other participants: with any other choice none is offered and nobody is shown', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones seen by rank', 2);
  await browseAs(auctioneer.session);
  const auctionId = await newAuctionAtOfferRules(page, phones.name);

  // Each choice is offered in the platform's words.
  await expect(choice(page, 'Offer visibility', 'Price')).toContainText(
    'Nothing of other offers; afterwards the winning price',
  );

  for (const others of ['Price', 'Rank', 'Hidden']) {
    await choice(page, 'Offer visibility', others).click();
    await expect(choices(page, 'How the others are shown')).toHaveCount(0);
    await expect(
      page.getByText('Only full offers ever show the other participants', { exact: false }),
    ).toBeVisible();
  }
  await choice(page, 'Offer visibility', 'Full').click();
  await expect(choice(page, 'How the others are shown', 'Alias')).toBeChecked();

  // Saved by rank: nobody is shown, whatever was chosen while offers were full.
  await choice(page, 'Offer visibility', 'Rank').click();
  await saveAndGoOn(page);

  expect(protocolOf((await read(auctioneer.session, auctionId)).auction)).toEqual({
    mechanism: 'OPEN',
    offerVisibility: 'RANK',
    participantVisibility: 'HIDDEN',
  });
});

test('the three kinds of price rule, each with its window and its jump guard, are saved in order and read back', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones with three rules', 2);
  await browseAs(auctioneer.session);
  const auctionId = await newAuctionAtOfferRules(page, phones.name);

  // Steps for the first thirty minutes: one, two or five of them.
  for (const multiple of ['×3', '×10']) {
    await rule(page, 1).getByRole('button', { name: multiple, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(rule(page, 1).getByLabel('Minutes')).toHaveValue('30');

  // Then two percent for an hour, by no more than 2,000.
  await chooseKind(page, 2, 'Fixed %');
  await rule(page, 2).getByLabel('Percentage').fill('2');
  await rule(page, 2).getByLabel('Hours').fill('1');
  await rule(page, 2).getByLabel('Minutes').fill('0');
  await rule(page, 2).getByRole('switch', { name: 'Jump guard' }).click();
  await rule(page, 2).getByLabel('Jump guard max').fill('2000');

  // Then two to five percent until the close, by 500 to 3,000.
  await chooseKind(page, 3, '% range');
  await rule(page, 3).getByLabel('From').fill('2');
  await rule(page, 3).getByLabel('To', { exact: true }).fill('5');
  await rule(page, 3).getByRole('switch', { name: 'Jump guard' }).click();
  await rule(page, 3).getByLabel('Jump guard max').fill('3000');

  // A range's guard needs both ends: said before anything is sent.
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.locator('#offer-rules-rules').getByRole('alert')).toHaveText(
    'Rule 3: Jump guard min is required for a percentage range.',
  );
  expect(protocolOf((await read(auctioneer.session, auctionId)).auction)).toBeNull();
  await rule(page, 3).getByLabel('Jump guard min').fill('500');
  await saveAndGoOn(page);

  expect(wholePriceRulesOf((await read(auctioneer.session, auctionId)).auction)).toEqual([
    {
      order: 1,
      type: 'STEP_BASED_OFFER_PRICE_POLICY',
      windowDuration: 'PT30M',
      amounts: [1000],
      steps: [1, 2, 5],
      guard: null,
    },
    {
      order: 2,
      type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
      windowDuration: 'PT1H',
      amounts: [2],
      steps: null,
      guard: [null, 2000],
    },
    {
      order: 3,
      type: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
      windowDuration: 'PT0S',
      amounts: [2, 5],
      steps: null,
      guard: [500, 3000],
    },
  ]);

  // Read back by the screen, each rule in one line.
  await openSetup(page, auctionId, 2);
  await expect(savedRules(page)).toHaveText([
    /Rule 1\s*Steps of ₹1,000 \(1, 2 or 5 steps\), for 30 minutes/,
    /Rule 2\s*2% per offer, at most ₹2,000, for 1 hour/,
    /Rule 3\s*2% to 5% per offer, between ₹500 and ₹3,000, until the close/,
  ]);
});

test('a price rule that cannot be saved is said at the rules, and what was typed stays', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones with a wrong rule', 2);
  await browseAs(auctioneer.session);
  const auctionId = await newAuctionAtOfferRules(page, phones.name);
  const rules = page.locator('#offer-rules-rules');

  // The screen's own check: a rule needs an amount.
  await page.getByLabel('One step').fill('');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(rules.getByRole('alert')).toHaveText(
    'Rule 1: give a step or a percentage above zero.',
  );

  // The backend's refusal, in its sentence: the currency has no third decimal place.
  await page.getByLabel('One step').fill('0.001');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(rules.getByRole('alert')).toHaveText(
    /^The amount .0\.001 of .+ has more decimals than the currency allows \(2\)$/,
  );
  await expect(page.getByLabel('One step')).toHaveValue('0.001');
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  expect(protocolOf((await read(auctioneer.session, auctionId)).auction)).toBeNull();

  // Put right, it is saved.
  await page.getByLabel('One step').fill('250');
  await saveAndGoOn(page);
  expect(protocolOf((await read(auctioneer.session, auctionId)).auction)?.mechanism).toBe('OPEN');
});
