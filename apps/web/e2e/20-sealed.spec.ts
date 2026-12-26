/**
 * A sealed auction set up on the real backend: its sealed offer policy is set with the protocol
 * by the first save, read back, changed on its own, and the auction is published from the list
 * (brief B2, "Sealed: sealed offer policy"; setup.md, "Sealed"). After a change of the mechanism
 * the backend deletes nothing: what no longer applies is deleted on the screen and what is
 * missing added (brief B2, "After the first save").
 */
import {
  addPolicy,
  getAuction,
  getSetupSummary,
  nameOf,
  setOfferRules,
  type Auction,
  type OfferRulesInput,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  choice,
  held,
  openPublishDialog,
  openSetup,
  platformLineOf,
  priceRuleLinesOf,
  saveAndGoOn,
  schedule,
  statusOf,
  platformDescription,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const editor = (page: Page): Locator =>
  page.getByRole('group', { name: 'Rules for sealed offers', exact: true });
/** Where the saved rules are listed: the wizard's summary beside the screen says the same line. */
const sealedSection = (page: Page): Locator => page.getByRole('region', { name: 'Sealed offers' });
const editRules = (page: Page): Locator =>
  page.getByRole('button', { name: 'Edit the rules for sealed offers' });

/** The policies the backend holds, by the names of their types. */
const typesHeldBy = (auction: Auction): string[] =>
  (auction.policies ?? []).map((policy) => nameOf(policy.type));

/** The sealed offer policy the backend holds: "2 true". */
/** The saved rules for sealed offers in the platform's line, which their row shows as it is. */
const sealedLineOf = (viewer: ApiSession, auctionId: string) =>
  platformLineOf(viewer, auctionId, 'SEALED_OFFER_POLICY');

function sealedOffersOf(auction: Auction): string | null {
  const policy = (auction.policies ?? []).find(
    (one) => nameOf(one.type) === 'SEALED_OFFER_POLICY',
  ) as { revisions?: number; improvingOnly?: boolean } | undefined;
  return policy ? `${policy.revisions} ${policy.improvingOnly}` : null;
}

test('a sealed auction is set on the screen with how its offers are replaced, read back, changed on its own, and published once a tie is broken', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);

  // A sealed auction takes no price rules: it asks how an offer is replaced.
  await choice(page, 'Mechanism', 'Sealed').click();
  await expect(page.getByRole('button', { name: 'Add a rule' })).toHaveCount(0);
  await expect(page.getByLabel('Replacements allowed')).toHaveValue('1');
  await expect(page.getByRole('switch', { name: 'Improving only' })).toBeChecked();
  await expect(page.getByText(/higher in this forward auction/)).toBeVisible();

  // Without a number nothing is sent.
  await page.getByLabel('Replacements allowed').fill('');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('Give how many times an offer may be replaced: a whole number, 0 or more.'),
  ).toBeVisible();
  expect((await held(viewer, draft.id)).protocol ?? null).toBeNull();

  await page.getByLabel('Replacements allowed').fill('2');
  // What the rules come to is said by the platform, from its preview.
  await expect(platformDescription(page)).toContainText('One sealed Bid per bidder');
  await expect(platformDescription(page)).toContainText(/replaced (2 times|twice)/);
  await saveAndGoOn(page);

  const saved = await held(viewer, draft.id);
  expect(nameOf(saved.protocol!.mechanism)).toBe('SEALED');
  expect(sealedOffersOf(saved)).toBe('2 true');
  expect(typesHeldBy(saved)).not.toContain('PRICE_PROGRESSION_POLICY');
  // Nothing of the offer rules is missing.
  expect((await getSetupSummary(viewer.api, draft.id)).steps?.OFFER_RULES?.missing ?? []).toEqual(
    [],
  );

  // Read back by the screen: the mechanism, and the policy in the platform's line.
  await openSetup(page, draft.id, 2);
  await expect(choice(page, 'Mechanism', 'Sealed')).toBeChecked();
  const firstLine = await sealedLineOf(viewer, draft.id);
  expect(firstLine).toMatch(/2 times/);
  await expect(sealedSection(page).getByText(firstLine, { exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Price rules' })).toHaveCount(0);

  // Changed on its own, under its own id.
  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('1');
  await editor(page).getByRole('switch', { name: 'Improving only' }).click();
  await editor(page).getByRole('button', { name: 'Save rules' }).click();
  await expect(editor(page)).toHaveCount(0);
  expect(sealedOffersOf(await held(viewer, draft.id))).toBe('1 false');
  // The row says the changed rules in the platform's line, never the one of before.
  const changedLine = await sealedLineOf(viewer, draft.id);
  expect(changedLine).not.toBe(firstLine);
  await expect(sealedSection(page).getByText(changedLine, { exact: true })).toBeVisible();
  await expect(sealedSection(page).getByText(firstLine, { exact: true })).toHaveCount(0);

  // No replacement at all: the first offer is final.
  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('0');
  await expect(editor(page).getByRole('switch', { name: 'Improving only' })).toBeDisabled();
  await editor(page).getByRole('button', { name: 'Save rules' }).click();
  await expect(editor(page)).toHaveCount(0);
  expect(sealedOffersOf(await held(viewer, draft.id))).toMatch(/^0 /);
  const finalLine = await sealedLineOf(viewer, draft.id);
  expect(finalLine).not.toBe(changedLine);
  await expect(sealedSection(page).getByText(finalLine, { exact: true })).toBeVisible();

  // The wizard kept the auction's version through both changes: the protocol is saved without a question.
  await choice(page, 'Offer visibility', 'Rank').click();
  await saveAndGoOn(page);
  expect(nameOf((await held(viewer, draft.id)).protocol!.offerVisibility)).toBe('RANK');

  // Sealed offers can tie: the Award screen's choice is T20-19's, so the tie is broken here.
  await schedule(viewer, draft.id);
  await addPolicy(viewer.api, draft.id, {
    type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
    name: 'Earliest offer wins a tie',
  });
  const dialog = await openPublishDialog(page, draft.title);
  await dialog.getByRole('radio', { name: 'Nobody enters once the auction has started' }).check();
  await dialog.getByRole('button', { name: 'Publish auction' }).click();
  await expect(page.getByText(`Published “${draft.title}”`)).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('PUBLISHED');

  // Published, its rules are shown and no longer changed.
  await openSetup(page, draft.id, 2);
  await expect(sealedSection(page).getByText(finalLine, { exact: true })).toBeVisible();
  await expect(editRules(page)).toHaveCount(0);
});

test('a sealed offer policy changed elsewhere meanwhile is asked about by the wizard, not overwritten', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await choice(page, 'Mechanism', 'Sealed').click();
  await saveAndGoOn(page);
  await openSetup(page, draft.id, 2);
  await expect(editRules(page)).toBeVisible();

  // Another session changes the auction: the page's version is stale now.
  await schedule(viewer, draft.id);

  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('5');
  await editor(page).getByRole('button', { name: 'Save rules' }).click();

  await expect(
    page.getByRole('alertdialog', { name: 'Someone else changed this auction' }),
  ).toBeVisible();
  expect(sealedOffersOf(await held(viewer, draft.id))).toBe('1 true');
});

const SEEN = { participantVisibility: 'HIDDEN', offerVisibility: 'RANK' } as const;
const SEALED_RULES: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', ...SEEN },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};
const OPEN_RULES: OfferRulesInput = {
  protocol: { mechanism: 'OPEN', ...SEEN },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT30M',
        steps: [1, 2],
        value: 100,
      },
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 2,
        windowDuration: 'PT0S',
        value: 2,
      },
    ],
  },
};

async function setRules(viewer: ApiSession, auctionId: string, rules: OfferRulesInput) {
  const { etag } = await getAuction(viewer.api, auctionId, []);
  await setOfferRules(viewer.api, auctionId, rules, etag);
}

/** What the setup summary still asks of the offer rules, by its codes. */
async function missingOfferRules(viewer: ApiSession, auctionId: string): Promise<string[]> {
  const summary = await getSetupSummary(viewer.api, auctionId);
  return (summary.steps?.OFFER_RULES?.missing ?? []).map((finding) => finding.code ?? '');
}

/** The rules of the price progression the backend holds: "STEP_BASED_OFFER_PRICE_POLICY 750 PT0S". */
function priceRulesOf(auction: Auction): string[] {
  const progression = (auction.policies ?? []).find(
    (policy) => nameOf(policy.type) === 'PRICE_PROGRESSION_POLICY',
  ) as
    | { policies?: { type: Record<string, string>; value?: number; windowDuration?: string }[] }
    | undefined;
  return (progression?.policies ?? []).map(
    (one) => `${nameOf(one.type)} ${one.value} ${one.windowDuration}`,
  );
}

const firstRule = (page: Page): Locator => page.getByRole('group', { name: 'Rule 1', exact: true });
const deleteSealedRules = (page: Page): Locator =>
  page.getByRole('button', { name: 'Delete the rules for sealed offers' });

test('a sealed auction made open: its sealed offer policy no longer applies and is deleted, and its first price rule is added', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setRules(viewer, draft.id, SEALED_RULES);
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await expect(editRules(page)).toBeVisible();

  // The mechanism changes inside the protocol; the backend deletes nothing.
  await choice(page, 'Mechanism', 'Open').click();
  await saveAndGoOn(page);
  expect(await missingOfferRules(viewer, draft.id)).toEqual([
    'setup.offer.rules.price.progression.policy.required',
    'setup.policy.not.for.mechanism',
  ]);

  await openSetup(page, draft.id, 2);
  await expect(page.getByText('Does not apply to an open auction: delete it.')).toBeVisible();
  await expect(editRules(page)).toHaveCount(0);
  await expect(page.getByText(/No price rules are saved/)).toBeVisible();

  // The policy that no longer applies goes first here; the backend takes either order.
  await deleteSealedRules(page).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Delete the rules for sealed offers?');
  await expect(question).toContainText('They do not apply to an open auction.');
  await question.getByRole('button', { name: 'Delete rules' }).click();
  await expect(page.getByText(/Does not apply/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Sealed offers' })).toHaveCount(0);
  expect(sealedOffersOf(await held(viewer, draft.id))).toBeNull();

  // The first price rule: of any open kind, until the close.
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(
    firstRule(page).getByRole('radiogroup', { name: 'Rule 1 moves the price by' }),
  ).toBeVisible();
  await expect(firstRule(page).getByRole('combobox', { name: 'Where it runs' })).toHaveCount(0);
  await firstRule(page).getByLabel('One step').fill('750');
  await firstRule(page).getByRole('button', { name: 'Add rule' }).click();
  await expect(firstRule(page)).toHaveCount(0);
  const priceRules = page.getByRole('list', { name: 'Price rules' }).getByRole('listitem');
  await expect(priceRules).toHaveText([/Steps of ₹750 .*until the close/]);

  expect(priceRulesOf(await held(viewer, draft.id))).toEqual([
    'STEP_BASED_OFFER_PRICE_POLICY 750 PT0S',
  ]);
  expect(await missingOfferRules(viewer, draft.id)).toEqual([]);

  // The list it became is the one every open auction has: a second rule goes before the last.
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(
    page
      .getByRole('group', { name: 'New rule', exact: true })
      .getByRole('combobox', { name: 'Where it runs' }),
  ).toContainText('Before rule 1, the last');
});

test('an open auction made sealed: its price rules no longer apply and are deleted together, and the rules for sealed offers are added', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setRules(viewer, draft.id, OPEN_RULES);
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  const priceRules = page.getByRole('list', { name: 'Price rules' }).getByRole('listitem');
  await expect(priceRules).toHaveCount(2);

  await choice(page, 'Mechanism', 'Sealed').click();
  await saveAndGoOn(page);
  expect(await missingOfferRules(viewer, draft.id)).toEqual([
    'setup.offer.rules.sealed.offer.policy.required',
    'setup.policy.not.for.mechanism',
  ]);

  await openSetup(page, draft.id, 2);
  await expect(priceRules).toHaveCount(2);
  await expect(
    page.getByText('Price rules do not apply to a sealed auction: delete them.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit rule 1' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add a rule' })).toHaveCount(0);
  await expect(page.getByText('No rules for sealed offers are saved.')).toBeVisible();

  // What is missing is added: the rules for sealed offers.
  await page.getByRole('button', { name: 'Add the rules for sealed offers' }).click();
  await editor(page).getByLabel('Replacements allowed').fill('3');
  await editor(page).getByRole('button', { name: 'Add rules' }).click();
  await expect(editor(page)).toHaveCount(0);
  const addedLine = await sealedLineOf(viewer, draft.id);
  expect(addedLine).toMatch(/3 times/);
  await expect(sealedSection(page).getByText(addedLine, { exact: true })).toBeVisible();
  // Now that it is there, it is changed like any saved one.
  await expect(editRules(page)).toBeVisible();
  expect(sealedOffersOf(await held(viewer, draft.id))).toBe('3 true');

  // What no longer applies is deleted: both price rules, together.
  await page.getByRole('button', { name: 'Delete the price rules' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Delete the price rules?');
  await expect(question).toContainText('All 2 rules are deleted together.');
  await question.getByRole('button', { name: 'Delete rules' }).click();
  await expect(page.getByRole('list', { name: 'Price rules' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Price rules' })).toHaveCount(0);

  const sealed = await held(viewer, draft.id);
  expect(typesHeldBy(sealed)).not.toContain('PRICE_PROGRESSION_POLICY');
  expect(await missingOfferRules(viewer, draft.id)).toEqual([]);
});

test('a sealed auction made clocked is given its first clock rule', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setRules(viewer, draft.id, SEALED_RULES);
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);

  await choice(page, 'Mechanism', 'Clocked').click();
  await saveAndGoOn(page);
  await openSetup(page, draft.id, 2);
  await expect(page.getByText('Does not apply to a clocked auction: delete it.')).toBeVisible();
  await expect(page.getByText(/A clocked auction needs at least one/)).toBeVisible();

  await page.getByRole('button', { name: 'Add a rule' }).click();
  await firstRule(page).getByLabel('Drops by').fill('500');
  await firstRule(page).getByLabel('Floor price').fill('8000');
  await firstRule(page).getByRole('button', { name: 'Add rule' }).click();
  await expect(firstRule(page)).toHaveCount(0);
  const clockLines = await priceRuleLinesOf(viewer, draft.id);
  expect(clockLines).toEqual([expect.stringMatching(/^Drops ₹500 .*floor of ₹8,000/)]);
  await expect(page.getByRole('list', { name: 'Clock rules' }).getByRole('listitem')).toContainText(
    clockLines,
  );

  await deleteSealedRules(page).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete rules' }).click();
  await expect(page.getByText(/Does not apply/)).toHaveCount(0);

  const clocked = await held(viewer, draft.id);
  expect(priceRulesOf(clocked)).toEqual(['CLOCK_BASED_PRICE_CHANGE_POLICY 500 PT0S']);
  expect(sealedOffersOf(clocked)).toBeNull();
  expect(await missingOfferRules(viewer, draft.id)).toEqual([]);
});
