/**
 * A clocked auction set up on the real backend, in both formats: its format with the one setting
 * that format takes, saved inside the protocol with the clock rules by the first save, read back,
 * changed later as a block, and published from the list (brief B2, "Clocked"; setup.md, "Clocked,
 * first acceptance" and "Clocked, last remaining"). Once saved, each clock rule is changed, added
 * and deleted on its own, and after a change of the mechanism the rules that no longer apply are
 * deleted and the fitting ones added (brief B2, "After the first save").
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

import { SAVE_AND_CONTINUE, findInList, openMenuOf, openSetup, statusOf } from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const choice = (page: Page, group: string, name: string): Locator =>
  page
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name: new RegExp(`^${name}`) });
const rule = (page: Page, number: number): Locator =>
  page.getByRole('group', { name: `Rule ${number}`, exact: true });
const savedClockRules = (page: Page): Locator =>
  page.getByRole('list', { name: 'Clock rules' }).getByRole('listitem');

async function saveAndGoOn(page: Page): Promise<void> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Schedule and closing', level: 2 })).toBeVisible();
}

async function held(viewer: ApiSession, auctionId: string): Promise<Auction> {
  return (await getAuction(viewer.api, auctionId)).data;
}

/** The protocol as the backend holds it, by the names a request sends. */
function protocolOf(auction: Auction) {
  const protocol = auction.protocol as
    | (Record<string, Record<string, string> | string | undefined> & { responseTime?: string })
    | undefined;
  if (!protocol) return null;
  const named = (key: string) =>
    protocol[key] ? nameOf(protocol[key] as Record<string, string>) : undefined;
  return {
    mechanism: named('mechanism'),
    format: named('format'),
    onThreshold: named('onThreshold'),
    responseTime: protocol.responseTime,
  };
}

interface HeldClockRule {
  order: number;
  name?: string;
  windowDuration?: string;
  basis?: string;
  value?: number;
  duration?: string;
  thresholdPrice?: number;
}

/** The clock rules the backend holds, in their order: "Clock rule 1 AMOUNT_BASED 500 PT10M 8000 PT0S". */
function clockRulesOf(auction: Auction): string[] {
  const progression = (auction.policies ?? []).find(
    (policy) => nameOf(policy.type) === 'PRICE_PROGRESSION_POLICY',
  ) as { policies?: HeldClockRule[] } | undefined;
  return [...(progression?.policies ?? [])]
    .sort((one, other) => one.order - other.order)
    .map((one) =>
      [one.name, one.basis, one.value, one.duration, one.thresholdPrice, one.windowDuration].join(
        ' ',
      ),
    );
}

/** A start three days ahead and two hours of offers: all a clock with its rules needs besides. */
async function schedule(auctioneer: ApiSession, auctionId: string): Promise<void> {
  const { etag } = await getAuction(auctioneer.api, auctionId, []);
  const startTime = new Date(Date.now() + 3 * 86_400_000).toISOString().replace('Z', '+00:00');
  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: auctionId }, header: { 'If-Match': etag } },
    body: { startTime, endMode: 'DURATION', offerDuration: 'PT2H' },
  });
}

async function openPublishDialog(page: Page, title: string): Promise<Locator> {
  await findInList(page, title, 'draft');
  await openMenuOf(page, title);
  await page.getByRole('menuitem', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `Publish “${title}”?` })).toBeVisible();
  return dialog;
}

test('a first acceptance clock is set on the screen, read back, takes no reserve, and is published with the answer to who can still enter', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);

  // The format and which way the price moves: the seeded auction sells.
  await choice(page, 'Mechanism', 'Clocked').click();
  await expect(choice(page, 'Clock format', 'First acceptance')).toBeChecked();
  await expect(page.getByText('In this forward auction the price falls to a floor.')).toBeVisible();
  await expect(choice(page, 'At the floor', 'Hold')).toBeChecked();
  await choice(page, 'At the floor', 'Close').click();

  // Two clock rules: an amount for half an hour, then a percentage until the close.
  await expect(rule(page, 1).getByText(/At least 5 seconds/)).toBeVisible();
  await rule(page, 1).getByLabel('Drops by').fill('500');
  await rule(page, 1).getByLabel('Floor price').fill('8000');
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await rule(page, 2).getByRole('radio', { name: 'Percentage' }).click();
  await rule(page, 2).getByLabel('Drops by').fill('2');
  await rule(page, 2).getByLabel('Every, minutes').fill('5');
  await rule(page, 2).getByLabel('Floor price').fill('6000');

  // A tick under five seconds is not sent.
  await rule(page, 1).getByLabel('Every, minutes').fill('0');
  await rule(page, 1).getByLabel('Every, seconds').fill('3');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('Rule 1: the price must stand for at least 5 seconds between two ticks.'),
  ).toBeVisible();
  expect((await held(viewer, draft.id)).protocol ?? null).toBeNull();

  await rule(page, 1).getByLabel('Every, seconds').fill('0');
  await rule(page, 1).getByLabel('Every, minutes').fill('10');
  await saveAndGoOn(page);

  const saved = await held(viewer, draft.id);
  expect(protocolOf(saved)).toEqual({
    mechanism: 'CLOCKED',
    format: 'FIRST_ACCEPTANCE',
    onThreshold: 'CLOSE',
    responseTime: undefined,
  });
  expect(clockRulesOf(saved)).toEqual([
    'Clock rule 1 AMOUNT_BASED 500 PT10M 8000 PT30M',
    'Clock rule 2 PERCENTAGE_BASED 2 PT5M 6000 PT0S',
  ]);

  // Read back by the screen: the setting, and the rules in words.
  await openSetup(page, draft.id, 2);
  await expect(choice(page, 'Clock format', 'First acceptance')).toBeChecked();
  await expect(choice(page, 'At the floor', 'Close')).toBeChecked();
  await expect(savedClockRules(page)).toHaveText([
    /Drops ₹500 every 10 minutes, down to a floor of ₹8,000, for 30 minutes/,
    /Drops 2% every 5 minutes, down to a floor of ₹6,000, until the close/,
  ]);

  // The setting is changed later inside the protocol.
  await choice(page, 'At the floor', 'Hold').click();
  await saveAndGoOn(page);
  expect(protocolOf(await held(viewer, draft.id))?.onThreshold).toBe('HOLD');

  // The first to accept wins, so the Basics screen offers no reserve price.
  await openSetup(page, draft.id, 1);
  await expect(page.getByText(/This auction runs a first acceptance clock/)).toBeVisible();
  await expect(page.getByRole('switch', { name: /reserve/i })).toHaveCount(0);

  // Published from the list: a first acceptance clock asks until when people can enter.
  await schedule(viewer, draft.id);
  const dialog = await openPublishDialog(page, draft.title);
  await expect(dialog.getByRole('radio')).toHaveCount(3);
  await dialog.getByRole('radio', { name: 'People can enter until the scheduled close' }).check();
  await dialog.getByRole('button', { name: 'Publish auction' }).click();
  await expect(page.getByText(`Published “${draft.title}”`)).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('PUBLISHED');

  // Published, its offer rules are shown and no longer changed.
  await openSetup(page, draft.id, 2);
  await expect(savedClockRules(page)).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Add a rule' })).toHaveCount(0);
});

test('a last remaining clock is set with its response time, changed later, and published without a question once a tie is broken', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);

  await choice(page, 'Mechanism', 'Clocked').click();
  await choice(page, 'Clock format', 'Last remaining').click();
  await expect(
    page.getByText('In this forward auction the price rises to a ceiling.'),
  ).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: /^At the/ })).toHaveCount(0);
  await expect(page.getByText(/At least 15 seconds/)).toBeVisible();
  await rule(page, 1).getByLabel('Rises by').fill('500');
  await rule(page, 1).getByLabel('Ceiling price').fill('12000');

  // A response time under fifteen seconds is not sent.
  await page.getByLabel('Response time, minutes').fill('0');
  await page.getByLabel('Response time, seconds').fill('10');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('The response time of a clock must be at least 15 seconds'),
  ).toBeVisible();
  expect((await held(viewer, draft.id)).protocol ?? null).toBeNull();

  await page.getByLabel('Response time, seconds').fill('45');
  await saveAndGoOn(page);
  const saved = await held(viewer, draft.id);
  expect(protocolOf(saved)).toEqual({
    mechanism: 'CLOCKED',
    format: 'LAST_REMAINING',
    onThreshold: undefined,
    responseTime: 'PT45S',
  });
  expect(clockRulesOf(saved)).toEqual(['Clock rule 1 AMOUNT_BASED 500 PT10M 12000 PT0S']);

  // Read back, and the response time changed inside the protocol.
  await openSetup(page, draft.id, 2);
  await expect(page.getByLabel('Response time, seconds')).toHaveValue('45');
  await expect(savedClockRules(page)).toHaveText([
    /Rises ₹500 every 10 minutes, up to a ceiling of ₹12,000, until the close/,
  ]);
  await page.getByLabel('Response time, minutes').fill('1');
  await page.getByLabel('Response time, seconds').fill('30');
  await saveAndGoOn(page);
  expect(protocolOf(await held(viewer, draft.id))?.responseTime).toBe('PT1M30S');

  // Several can stop at one price: without a way to break a tie it is not published.
  await schedule(viewer, draft.id);
  const refused = await openPublishDialog(page, draft.title);
  await expect(refused.getByText(/choose how a tie is broken/)).toBeVisible();
  await expect(refused.getByRole('button', { name: 'Publish auction' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Nobody enters a last remaining clock once it runs, so publishing has nothing to ask.
  await addPolicy(viewer.api, draft.id, {
    type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
    name: 'Earliest offer wins a tie',
  });
  const dialog = await openPublishDialog(page, draft.title);
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Publish auction' }).click();
  await expect(page.getByText(`Published “${draft.title}”`)).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('PUBLISHED');
});

test('what the backend refuses of a clock rule is said at the clock rules, in its sentence', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 2);

  await choice(page, 'Mechanism', 'Clocked').click();
  await rule(page, 1).getByLabel('Drops by').fill('500.005');
  await rule(page, 1).getByLabel('Floor price').fill('8000');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();

  await expect(
    page.getByText(
      /^The amount .500\.005 of Clock rule 1 has more decimals than the currency allows \(2\)$/,
    ),
  ).toBeVisible();
  await expect(rule(page, 1).getByLabel('Drops by')).toHaveValue('500.005');
  expect((await held(auctioneer.session, draft.id)).protocol ?? null).toBeNull();
});

/** A first acceptance clock as the guide writes it, with the clock rules given. */
function firstAcceptanceClock(
  ...rules: { windowDuration: string; value: number; thresholdPrice: number }[]
): OfferRulesInput {
  return {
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
      policies: rules.map((one, index) => ({
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: `Clock rule ${index + 1}`,
        order: index + 1,
        basis: 'AMOUNT_BASED',
        duration: 'PT10M',
        ...one,
      })),
    },
  };
}

async function setClock(
  viewer: ApiSession,
  auctionId: string,
  rules: OfferRulesInput,
): Promise<void> {
  const { etag } = await getAuction(viewer.api, auctionId, []);
  await setOfferRules(viewer.api, auctionId, rules, etag);
}

const editor = (page: Page, name: string): Locator =>
  page.getByRole('group', { name, exact: true });

test('on a saved clock a rule is changed, one is added before the last and one is deleted, each keeping the name of its place', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setClock(
    viewer,
    draft.id,
    firstAcceptanceClock(
      { windowDuration: 'PT30M', value: 500, thresholdPrice: 8000 },
      { windowDuration: 'PT0S', value: 200, thresholdPrice: 6000 },
    ),
  );
  const heldRules = async () => clockRulesOf(await held(viewer, draft.id));
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await expect(savedClockRules(page)).toHaveCount(2);

  // Changed: under its own id, at its place.
  await page.getByRole('button', { name: 'Edit rule 1' }).click();
  await editor(page, 'Rule 1').getByLabel('Drops by').fill('250');
  await editor(page, 'Rule 1').getByRole('button', { name: 'Save rule' }).click();
  await expect(editor(page, 'Rule 1')).toHaveCount(0);
  await expect(savedClockRules(page).first()).toContainText('Drops ₹250 every 10 minutes');
  expect(await heldRules()).toEqual([
    'Clock rule 1 AMOUNT_BASED 250 PT10M 8000 PT30M',
    'Clock rule 2 AMOUNT_BASED 200 PT10M 6000 PT0S',
  ]);

  // Refused by the backend: said in the editor, in its sentence, with what was typed kept.
  await page.getByRole('button', { name: 'Edit rule 2' }).click();
  await editor(page, 'Rule 2').getByLabel('Floor price').fill('6000.005');
  await editor(page, 'Rule 2').getByRole('button', { name: 'Save rule' }).click();
  await expect(editor(page, 'Rule 2').getByRole('alert')).toHaveText(
    /^The amount .6000\.005 of Clock rule 2 has more decimals than the currency allows \(2\)$/,
  );
  await expect(editor(page, 'Rule 2').getByLabel('Floor price')).toHaveValue('6000.005');
  await editor(page, 'Rule 2').getByRole('button', { name: 'Cancel' }).click();

  // Added before the last: the rule behind it moves down, and is renamed to its new place.
  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(
    editor(page, 'New rule').getByRole('combobox', { name: 'Where it runs' }),
  ).toContainText('Before rule 2, the last');
  await editor(page, 'New rule').getByLabel('Drops by').fill('300');
  await editor(page, 'New rule').getByLabel('Floor price').fill('7000');
  await editor(page, 'New rule').getByRole('button', { name: 'Add rule' }).click();
  await expect(editor(page, 'New rule')).toHaveCount(0);
  await expect(savedClockRules(page)).toHaveCount(3);
  expect(await heldRules()).toEqual([
    'Clock rule 1 AMOUNT_BASED 250 PT10M 8000 PT30M',
    'Clock rule 2 AMOUNT_BASED 300 PT10M 7000 PT30M',
    'Clock rule 3 AMOUNT_BASED 200 PT10M 6000 PT0S',
  ]);

  // Deleted: the gap closes, and the rules behind it take the names of their new places.
  await page.getByRole('button', { name: 'Delete rule 1' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Delete rule 1?');
  await expect(question).toContainText('The rules after it move up one place.');
  await question.getByRole('button', { name: 'Delete rule' }).click();
  await expect(savedClockRules(page)).toHaveCount(2);
  await expect
    .poll(heldRules)
    .toEqual([
      'Clock rule 1 AMOUNT_BASED 300 PT10M 7000 PT30M',
      'Clock rule 2 AMOUNT_BASED 200 PT10M 6000 PT0S',
    ]);

  // The wizard kept the auction's version through all of it: the protocol is saved without a question.
  await expect(page.getByRole('button', { name: 'Add a rule' })).toBeEnabled();
  await choice(page, 'At the floor', 'Close').click();
  await saveAndGoOn(page);
  expect(protocolOf(await held(viewer, draft.id))?.onThreshold).toBe('CLOSE');
});

test('a clocked auction made open: its clock rule no longer applies, an open rule is added and the clock rule deleted', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await setClock(
    viewer,
    draft.id,
    firstAcceptanceClock({ windowDuration: 'PT0S', value: 500, thresholdPrice: 8000 }),
  );
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await expect(savedClockRules(page)).toHaveCount(1);

  // The mechanism changes inside the protocol; the backend deletes nothing.
  await choice(page, 'Mechanism', 'Open').click();
  await saveAndGoOn(page);
  expect(protocolOf(await held(viewer, draft.id))?.mechanism).toBe('OPEN');

  await openSetup(page, draft.id, 2);
  const priceRules = page.getByRole('list', { name: 'Price rules' }).getByRole('listitem');
  await expect(priceRules).toHaveCount(1);
  await expect(priceRules.first()).toContainText('Does not apply to an open auction: delete it.');
  // It is the only rule: a fitting one is added first.
  await expect(page.getByRole('button', { name: 'Delete rule 1' })).toBeDisabled();
  await expect(page.getByText(/add a rule first, then delete this one/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit rule 1' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Add a rule' }).click();
  await expect(
    editor(page, 'New rule').getByRole('radiogroup', { name: 'New rule moves the price by' }),
  ).toBeVisible();
  await editor(page, 'New rule').getByLabel('One step').fill('750');
  await editor(page, 'New rule').getByRole('button', { name: 'Add rule' }).click();
  await expect(priceRules).toHaveCount(2);

  // The clock rule is the last now: deleted, the rule of steps runs until the close.
  await page.getByRole('button', { name: 'Delete rule 2' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete rule' }).click();
  await expect(priceRules).toHaveCount(1);
  await expect(priceRules.first()).toContainText('Steps of ₹750');
  await expect(priceRules.first()).toContainText('until the close');
  await expect(page.getByText(/Does not apply/)).toHaveCount(0);

  const progression = ((await held(viewer, draft.id)).policies ?? []).find(
    (policy) => nameOf(policy.type) === 'PRICE_PROGRESSION_POLICY',
  ) as { policies: { type: Record<string, string>; value: number; windowDuration: string }[] };
  expect(
    progression.policies.map((one) => `${nameOf(one.type)} ${one.value} ${one.windowDuration}`),
  ).toEqual(['STEP_BASED_OFFER_PRICE_POLICY 750 PT0S']);
  // Nothing of the offer rules is missing any more.
  const summary = await getSetupSummary(viewer.api, draft.id);
  expect(summary.steps?.OFFER_RULES?.missing ?? []).toEqual([]);
});
