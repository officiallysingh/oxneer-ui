/**
 * The setup's second screen on the real backend: the offer rules of an open auction are set by
 * one save, the mechanism and both visibilities inside the protocol with the price rules, and
 * read back; afterwards the protocol is changed as a block. Only full offers show the other
 * participants, so with any other choice the screen offers none (brief B2; setup.md, "Screen 2").
 */
import {
  getAuction,
  nameOf,
  setOfferRules,
  updateAuction,
  type Auction,
  type OfferRulesInput,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  openSetup,
  pickListing,
  platformDescription,
  priceRuleLinesOf,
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
  // Each rule is said by the platform, from one preview of them all.
  await expect(platformDescription(rule(page, 2))).toContainText(
    'Bids are increased by percentage of 2%, capped at ₹2000.',
  );
  await expect(platformDescription(rule(page, 1))).toContainText(
    /Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹/,
  );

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

  // Read back by the screen, each rule in the platform's line.
  await openSetup(page, auctionId, 2);
  const lines = await priceRuleLinesOf(auctioneer.session, auctionId);
  expect(lines).toEqual([
    expect.stringMatching(/^Steps of ₹1,000 \(1, 2 or 5 steps\)/),
    expect.stringMatching(/^2% per (bid|ask), at most ₹2,000/),
    expect.stringMatching(/^2% to 5% per (bid|ask), ₹500 to ₹3,000, until the close$/),
  ]);
  await expect(savedRules(page)).toHaveText(lines.map((line, place) => `Rule ${place + 1}${line}`));
});

/** The guide's example: steps for thirty minutes, 2% for an hour, 2 to 5% until the close. */
const THREE_RULES: OfferRulesInput = {
  protocol: { mechanism: 'OPEN', participantVisibility: 'ALIAS', offerVisibility: 'FULL' },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT30M',
        steps: [1, 2, 5],
        value: 1000,
      },
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 2,
        windowDuration: 'PT1H',
        value: 2,
        jumpGuard: { max: 2000 },
      },
      {
        type: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
        order: 3,
        windowDuration: 'PT0S',
        min: 2,
        max: 5,
        jumpGuard: { min: 500, max: 3000 },
      },
    ],
  },
};

/** The saved rules in short, in their order: "STEP 750 PT30M". */
async function heldRules(viewer: ApiSession, auctionId: string): Promise<string[]> {
  const rules = wholePriceRulesOf((await read(viewer, auctionId)).auction);
  return rules.map(
    (one) => `${one.type.split('_')[0]} ${one.amounts.join('-')} ${one.windowDuration}`,
  );
}

test('on a saved auction a price rule is changed, one is added before the last and one is deleted, each read back', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setOfferRules(viewer.api, draft.id, THREE_RULES, (await read(viewer, draft.id)).etag);
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await expect(savedRules(page)).toHaveCount(3);
  const editor = (name: string) => page.getByRole('group', { name, exact: true });

  // Changed: under its own id, with its kind and its place kept.
  await page.getByRole('button', { name: 'Edit rule 1' }).click();
  await expect(editor('Rule 1').getByRole('radiogroup')).toHaveCount(0);
  await editor('Rule 1').getByLabel('One step').fill('750');
  // Said by the platform as it would be saved, among the other saved rules.
  await expect(platformDescription(editor('Rule 1'))).toContainText(
    'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹750.',
  );
  await editor('Rule 1').getByRole('button', { name: 'Save rule' }).click();
  // The editor closes once the rule is saved.
  await expect(editor('Rule 1')).toHaveCount(0);
  expect(await heldRules(viewer, draft.id)).toEqual([
    'STEP 750 PT30M',
    'FIXED 2 PT1H',
    'PERCENTAGE 2-5 PT0S',
  ]);
  // The row says the changed rule in the platform's line.
  const changed = await priceRuleLinesOf(viewer, draft.id);
  expect(changed[0]).toMatch(/^Steps of ₹750 \(1, 2 or 5 steps\)/);
  await expect(savedRules(page)).toContainText(changed);

  // Refused by the backend: said in the editor, in its sentence, with what was typed kept.
  await page.getByRole('button', { name: 'Edit rule 2' }).click();
  await editor('Rule 2').getByLabel('Jump guard max').fill('2000.005');
  await editor('Rule 2').getByRole('button', { name: 'Save rule' }).click();
  await expect(editor('Rule 2').getByRole('alert')).toHaveText(
    /^The amount .2000\.005 of .+ has more decimals than the currency allows \(2\)$/,
  );
  await expect(editor('Rule 2').getByLabel('Jump guard max')).toHaveValue('2000.005');
  await editor('Rule 2').getByRole('button', { name: 'Cancel' }).click();

  // Added: before the last, which stays the one that runs until the close.
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(editor('New rule').getByRole('combobox', { name: 'Where it runs' })).toContainText(
    'Before rule 3, the last',
  );
  await editor('New rule').getByRole('radio', { name: 'Fixed %' }).click();
  await editor('New rule').getByLabel('Percentage').fill('3');
  await editor('New rule').getByLabel('Minutes').fill('20');
  await editor('New rule').getByRole('button', { name: 'Add rule' }).click();
  await expect(savedRules(page)).toHaveCount(4);
  expect(await heldRules(viewer, draft.id)).toEqual([
    'STEP 750 PT30M',
    'FIXED 2 PT1H',
    'FIXED 3 PT20M',
    'PERCENTAGE 2-5 PT0S',
  ]);

  // Deleted: the last one goes, and the one before it runs until the close.
  await page.getByRole('button', { name: 'Delete rule 4' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Delete rule 4?');
  // The question says the rule in the platform's line, then what becomes of the others.
  const beforeDelete = await priceRuleLinesOf(viewer, draft.id);
  await expect(question).toContainText(`${beforeDelete[3]}. Rule 3 then runs until the close.`);
  await question.getByRole('button', { name: 'Delete rule' }).click();
  await expect(savedRules(page)).toHaveCount(3);
  expect(await heldRules(viewer, draft.id)).toEqual([
    'STEP 750 PT30M',
    'FIXED 2 PT1H',
    'FIXED 3 PT0S',
  ]);
  // The rule that is the last now is said anew: it runs until the close.
  const afterDelete = await priceRuleLinesOf(viewer, draft.id);
  expect(afterDelete[2]).toMatch(/^3% per (bid|ask), until the close$/);
  await expect(savedRules(page)).toContainText(afterDelete);

  // The wizard kept the auction's version through all of it: the protocol is saved without a question.
  await choice(page, 'Offer visibility', 'Price').click();
  await saveAndGoOn(page);
  expect(protocolOf((await read(viewer, draft.id)).auction)?.offerVisibility).toBe('PRICE');
});

test('a rule changed from an older state is refused and asked about, and the only rule cannot be deleted', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  const oneRule: OfferRulesInput = {
    ...THREE_RULES,
    priceProgressionPolicy: {
      ...THREE_RULES.priceProgressionPolicy!,
      policies: [
        {
          type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
          order: 1,
          windowDuration: 'PT0S',
          value: 2,
        },
      ],
    },
  };
  await setOfferRules(viewer.api, draft.id, oneRule, (await read(viewer, draft.id)).etag);
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await expect(savedRules(page)).toHaveCount(1);

  // An open auction needs a rule.
  await expect(page.getByRole('button', { name: 'Delete rule 1' })).toBeDisabled();
  await expect(page.getByText('the only one can be changed, not deleted')).toBeVisible();

  // A colleague saves something after this wizard read the auction.
  const opened = await read(viewer, draft.id);
  await updateAuction(
    viewer.api,
    draft.id,
    { description: `${draft.title}, described meanwhile` },
    opened.etag,
  );

  await page.getByRole('button', { name: 'Edit rule 1' }).click();
  await page.getByRole('group', { name: 'Rule 1', exact: true }).getByLabel('Percentage').fill('4');
  await page.getByRole('button', { name: 'Save rule' }).click();
  await expect(
    page.getByRole('alertdialog', { name: 'Someone else changed this auction' }),
  ).toBeVisible();
  expect(await heldRules(viewer, draft.id)).toEqual(['FIXED 2 PT0S']);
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
