/**
 * The Award screen on the real backend (brief B5; setup.md, "Screen 5: Award"): who wins is
 * shown; the first save posts how a tie is broken, the award confirmation, the winner's steps,
 * the reminder leads and what a missed deadline does together; afterwards the leads and that
 * answer are the screen's own settings. What the auction still needs is what the setup summary
 * finds. On a set phase the tie rule, the confirmation and the winner rule's name are each
 * changed on their own; a tie rule left behind by a change of the mechanism is deleted. So is
 * each of the winner's steps: added, changed whole and deleted, one call each, and the answer to
 * a missed deadline goes with the last mandatory one.
 */
import {
  changeProtocol,
  getAuction,
  nameOf,
  setOfferRules,
  setPostAuctionRules,
  updateAuction,
  type Auction,
  type OfferRulesInput,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  held,
  openSetup,
  platformDescription,
  platformLineOf,
  setLength,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const AWARD = 5;
const MISSED_DEADLINE = 'When the winner misses a deadline';
const TIE_MISSING = 'Offers can tie in this auction: choose how a tie is broken';
const LEADS_MISSING = 'Steps have deadlines: say how long before them the winner is reminded';
const ANSWER_MISSING =
  'The winner has mandatory steps: say whether a missed deadline ends the auction or waits for your decision';

const winnerSection = (page: Page) => page.getByRole('region', { name: 'Winner', exact: true });
const stepsSection = (page: Page) => page.getByRole('region', { name: 'Steps after the award' });
const remindersSection = (page: Page) => page.getByRole('region', { name: 'Reminders' });
const missedDeadline = (page: Page) => page.getByRole('region', { name: MISSED_DEADLINE });
const findings = (page: Page) => page.getByRole('region', { name: 'Findings on this screen' });

async function saveAndGoOnToReview(page: Page) {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: /^Review/, level: 2 })).toBeVisible();
}

/** Opens the editor of a new step of the kind. */
async function startStep(page: Page, kind: string): Promise<Locator> {
  await stepsSection(page).getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: kind }).click();
  return page.getByRole('group', { name: `New step: ${kind}` });
}

/** Adds the payment a winner's step starts as, due the given hours after the award. */
async function addPayment(page: Page, dueAfterHours: number) {
  const payment = await startStep(page, 'Payment');
  await setLength(payment, 'Deadline', dueAfterHours);
  await payment.getByRole('button', { name: 'Add step' }).click();
  await expect(payment).toHaveCount(0);
}

const SEALED: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', participantVisibility: 'HIDDEN', offerVisibility: 'RANK' },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};

async function makeSealed(viewer: ApiSession, auctionId: string) {
  const { etag } = await getAuction(viewer.api, auctionId, []);
  await setOfferRules(viewer.api, auctionId, SEALED, etag);
}

/** The policies of the clearing phase besides the winner rule: "RANDOM_TIE_BREAKING_POLICY", "AWARD_CONFIRMATION_POLICY PT48H AWARD". */
function awardPoliciesOf(auction: Auction): string[] {
  type Held = { confirmWithin?: string; onLapse?: Parameters<typeof nameOf>[0] };
  return (auction.policies ?? [])
    .filter((policy) => policy.phase && nameOf(policy.phase) === 'CLEARING')
    .map((policy) => {
      const type: string = policy.type ? nameOf(policy.type) : '';
      const { confirmWithin, onLapse } = policy as Held;
      return confirmWithin ? `${type} ${confirmWithin} ${onLapse ? nameOf(onLapse) : ''}` : type;
    })
    .filter((line) => line !== 'WINNER_DETERMINATION_POLICY' && line !== 'RESERVE_PRICE_POLICY');
}

/** "POST_AUCTION_PAYMENT_STEP mandatory PT72H" for each step after the auction, in the platform's order. */
function winnerStepsOf(auction: Auction): string[] {
  return (auction.workflow ?? [])
    .filter((step) => step.phase && nameOf(step.phase) === 'POST_AUCTION')
    .sort((one, other) => (one.order ?? 0) - (other.order ?? 0))
    .map(
      (step) =>
        `${step.type ? nameOf(step.type) : ''} ${step.mandatory ? 'mandatory' : 'optional'} ${step.deadline ?? 'no deadline'}`,
    );
}

const winnerRuleNameOf = (auction: Auction) =>
  (auction.policies ?? []).find(
    (policy) => policy.type && nameOf(policy.type) === 'WINNER_DETERMINATION_POLICY',
  )?.name;

/** The name of the auction's one step of the type, as its line and its controls say it. */
function stepNameOf(auction: Auction, type: string): string {
  const step = (auction.workflow ?? []).find((one) => one.type && nameOf(one.type) === type);
  if (!step?.name) throw new Error(`The auction has no ${type}`);
  return step.name;
}

const leadsOf = (auction: Auction) => auction.settings?.reminderLeads?.postAuction ?? [];
const answerOf = (auction: Auction) =>
  auction.settings?.missedDeadlineAction ? nameOf(auction.settings.missedDeadlineAction) : null;

test('a sealed auction is missing its tie rule; one save posts the tie rule, the confirmation, the winner’s payment, the leads and the answer to a missed deadline; they read back, and the leads and the answer are changed afterwards', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await makeSealed(viewer, draft.id);
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);

  // Who wins is shown, not chosen. Offers can tie here, and nothing says yet how a tie is broken.
  await expect(
    winnerSection(page).getByText('The highest bid wins and pays its own price'),
  ).toBeVisible();
  await expect(findings(page).getByText(TIE_MISSING)).toBeVisible();
  const tieRules = winnerSection(page).getByRole('radiogroup', { name: 'Tie-breaking' });
  await expect(tieRules.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(missedDeadline(page)).toHaveCount(0);

  await tieRules.getByRole('radio', { name: /^Random/ }).click();
  // What the tie rule and the confirmation come to is said by the platform, from its previews.
  const described = platformDescription(winnerSection(page));
  await expect(described.filter({ hasText: 'A tie is broken at random' })).toContainText(
    'If two or more offers tie for the win, the winner is picked at random',
  );
  await winnerSection(page).getByRole('switch', { name: 'Award confirmation' }).click();
  await setLength(winnerSection(page), 'Confirm within', 48);
  await winnerSection(page).getByRole('radio', { name: 'Award' }).click();
  await expect(
    described.filter({ hasText: 'Auctioneer confirms or rejects the award within 2 Days' }),
  ).toContainText(
    'If nobody decides within 2 Days of the close, the winner is awarded automatically',
  );

  // The payment of the whole price is mandatory: now a missed deadline is asked about, unanswered.
  await addPayment(page, 72);
  await expect(
    stepsSection(page).getByText('Mandatory · due 72 hours after the award'),
  ).toBeVisible();
  await expect(missedDeadline(page).getByRole('radio', { checked: true })).toHaveCount(0);
  await missedDeadline(page)
    .getByRole('radio', { name: /^I decide\./ })
    .click();
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();

  await saveAndGoOnToReview(page);

  const saved = await held(viewer, draft.id);
  expect(awardPoliciesOf(saved)).toEqual([
    'RANDOM_TIE_BREAKING_POLICY',
    'AWARD_CONFIRMATION_POLICY PT48H AWARD',
  ]);
  expect(winnerStepsOf(saved)).toEqual(['POST_AUCTION_PAYMENT_STEP mandatory PT72H']);
  expect(leadsOf(saved)).toEqual(['PT24H']);
  expect(answerOf(saved)).toBe('AWAIT_DECISION');

  // Read back as saved: each rule and step in the platform's line, and nothing of the award left
  // to find.
  await openSetup(page, draft.id, AWARD);
  for (const rule of ['RANDOM_TIE_BREAKING_POLICY', 'AWARD_CONFIRMATION_POLICY']) {
    await expect(
      winnerSection(page).getByText(await platformLineOf(viewer, draft.id, rule), { exact: true }),
    ).toBeVisible();
  }
  await expect(
    stepsSection(page).getByText(
      await platformLineOf(viewer, draft.id, 'POST_AUCTION_PAYMENT_STEP'),
      { exact: true },
    ),
  ).toBeVisible();
  await expect(missedDeadline(page).getByRole('radio', { name: /^I decide\./ })).toBeChecked();
  await expect(page.getByText(TIE_MISSING)).toHaveCount(0);

  // The leads and the answer are the screen's own: a save patches them with the auction's version.
  await missedDeadline(page)
    .getByRole('radio', { name: /^The auction ends\./ })
    .click();
  await remindersSection(page).getByRole('button', { name: 'Remove reminder 1' }).click();
  await saveAndGoOnToReview(page);

  const changed = await held(viewer, draft.id);
  expect(answerOf(changed)).toBe('END_AUCTION');
  expect(leadsOf(changed)).toEqual([]);

  // A step with a deadline and no reminder: the summary says what is missing.
  await openSetup(page, draft.id, AWARD);
  await expect(findings(page).getByText(LEADS_MISSING)).toBeVisible();
  await expect(
    missedDeadline(page).getByRole('radio', { name: /^The auction ends\./ }),
  ).toBeChecked();
});

test('an auction without a tie asks for no tie rule; a mandatory step needs a deadline; shares of the price above the whole of it are refused by the backend and said at the steps', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);

  await expect(
    winnerSection(page).getByText('The winner is awarded at the close, without a confirmation'),
  ).toBeVisible();
  await expect(winnerSection(page).getByRole('radiogroup', { name: 'Tie-breaking' })).toHaveCount(
    0,
  );
  await expect(
    stepsSection(page).getByText('No steps: nothing is asked of the winner on the platform.'),
  ).toBeVisible();

  // Bank details that must be given say by when; left optional they need no deadline.
  const bank = await startStep(page, 'Bank details');
  await bank.getByRole('button', { name: 'Add step' }).click();
  await expect(
    bank.getByText('After the auction a mandatory step and every payment need a deadline'),
  ).toBeVisible();
  await bank.getByRole('switch', { name: 'Mandatory' }).click();
  await bank.getByRole('button', { name: 'Add step' }).click();
  await expect(stepsSection(page).getByText('Optional · no deadline of its own')).toBeVisible();

  // Two payments, each of the whole price.
  await addPayment(page, 72);
  const second = await startStep(page, 'Payment');
  await second.getByLabel('Name', { exact: true }).first().fill('Second payment');
  await second.getByRole('group', { name: 'Head 1' }).getByLabel('Name').fill('Second share');
  await setLength(second, 'Deadline', 96);
  await second.getByRole('button', { name: 'Add step' }).click();
  await missedDeadline(page)
    .getByRole('radio', { name: /^The auction ends\./ })
    .click();
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();

  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(stepsSection(page).getByText(/would make up 200% of the price/)).toBeVisible();
  expect(winnerStepsOf(await held(viewer, draft.id))).toEqual([]);

  // Without the second payment the price is asked once, and the phase is saved.
  await stepsSection(page).getByRole('button', { name: 'Delete Second payment' }).click();
  await saveAndGoOnToReview(page);

  const saved = await held(viewer, draft.id);
  expect(winnerStepsOf(saved)).toEqual([
    'BANK_DETAIL_FORM_STEP optional no deadline',
    'POST_AUCTION_PAYMENT_STEP mandatory PT72H',
  ]);
  expect(awardPoliciesOf(saved)).toEqual([]);
  expect(answerOf(saved)).toBe('END_AUCTION');
});

test('where the auction buys, the lowest ask wins and a payment of the winner starts with a fee; saved without an answer to a missed deadline, the summary says it is missing', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const { etag } = await getAuction(viewer.api, draft.id, []);
  await updateAuction(viewer.api, draft.id, { direction: 'REVERSE' }, etag);
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);

  await expect(
    winnerSection(page).getByText('The lowest ask wins and is paid its own price'),
  ).toBeVisible();

  // The winner is paid: there is no price to take a share of.
  const payment = await startStep(page, 'Payment');
  const head = payment.getByRole('group', { name: 'Head 1' });
  await expect(head.getByRole('combobox', { name: 'Type' })).toHaveText(/Fee/);
  await head.getByRole('combobox', { name: 'Type' }).click();
  await expect(page.getByRole('option', { name: 'Share of the price' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await head.getByLabel('Name').fill('Supplier fee');
  await head.getByLabel('Description').fill('Fee of the winning supplier');
  await head.getByLabel(/^Amount/).fill('500');
  await setLength(payment, 'Deadline', 48);
  await payment.getByRole('button', { name: 'Add step' }).click();
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();

  // The question is asked and left unanswered: the step is saved all the same.
  await expect(missedDeadline(page).getByRole('radio', { checked: true })).toHaveCount(0);
  await saveAndGoOnToReview(page);

  const saved = await held(viewer, draft.id);
  expect(winnerStepsOf(saved)).toEqual(['POST_AUCTION_PAYMENT_STEP mandatory PT48H']);
  expect(answerOf(saved)).toBeNull();

  await openSetup(page, draft.id, AWARD);
  await expect(findings(page).getByText(ANSWER_MISSING)).toBeVisible();
  await missedDeadline(page)
    .getByRole('radio', { name: /^I decide\./ })
    .click();
  await saveAndGoOnToReview(page);
  expect(answerOf(await held(viewer, draft.id))).toBe('AWAIT_DECISION');
});

const EARLIEST = {
  type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
  name: 'Earliest offer wins a tie',
} as const;
const RANDOM = { type: 'RANDOM_TIE_BREAKING_POLICY', name: 'A tie is broken at random' } as const;
const CONFIRMATION = {
  type: 'AWARD_CONFIRMATION_POLICY',
  name: 'Award confirmation',
  confirmWithin: 'PT24H',
  onLapse: 'FAIL',
} as const;
const NO_CONFIRMATION = 'The winner is awarded at the close, without a confirmation';

test('on a set phase the tie rule is changed to the other one, the confirmation is changed, removed and added again, the winner rule is renamed and the tie rule removed, each on its own', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await makeSealed(viewer, draft.id);
  await setPostAuctionRules(viewer.api, draft.id, { policies: [EARLIEST, CONFIRMATION] });
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);
  const winner = winnerSection(page);

  // The tie rule: the saved one is deleted and the other one added.
  const earliestLine = await platformLineOf(viewer, draft.id, EARLIEST.type);
  await expect(winner.getByText(earliestLine, { exact: true })).toBeVisible();
  await winner.getByRole('button', { name: 'Change the tie rule' }).click();
  const tieEditor = winner.getByRole('group', { name: 'Tie rule' });
  await expect(tieEditor.getByRole('radio', { name: /^Earliest offer wins a tie/ })).toBeChecked();
  await tieEditor.getByRole('radio', { name: /^Random/ }).click();
  await tieEditor.getByRole('button', { name: 'Save tie rule' }).click();
  await expect(tieEditor).toHaveCount(0);
  await expect(
    winner.getByText(await platformLineOf(viewer, draft.id, RANDOM.type), { exact: true }),
  ).toBeVisible();
  await expect(winner.getByText(earliestLine, { exact: true })).toHaveCount(0);
  expect(awardPoliciesOf(await held(viewer, draft.id)).sort()).toEqual([
    'AWARD_CONFIRMATION_POLICY PT24H FAIL',
    'RANDOM_TIE_BREAKING_POLICY',
  ]);

  // The confirmation: changed under its id.
  await winner.getByRole('button', { name: 'Edit the award confirmation' }).click();
  const confirmationEditor = winner.getByRole('group', { name: 'Award confirmation' });
  await setLength(confirmationEditor, 'Confirm within', 48);
  await confirmationEditor.getByRole('radio', { name: 'Award' }).click();
  const confirmationLine = await platformLineOf(viewer, draft.id, CONFIRMATION.type);
  await confirmationEditor.getByRole('button', { name: 'Save confirmation' }).click();
  await expect(confirmationEditor).toHaveCount(0);
  expect(awardPoliciesOf(await held(viewer, draft.id))).toContain(
    'AWARD_CONFIRMATION_POLICY PT48H AWARD',
  );
  // The row says the changed confirmation in the platform's line, never the one of before.
  const confirmationLineChanged = await platformLineOf(viewer, draft.id, CONFIRMATION.type);
  expect(confirmationLineChanged).not.toBe(confirmationLine);
  await expect(winner.getByText(confirmationLineChanged, { exact: true })).toBeVisible();
  await expect(winner.getByText(confirmationLine, { exact: true })).toHaveCount(0);

  // Removed after a question, and added again as it comes.
  await winner.getByRole('button', { name: 'Remove the award confirmation' }).click();
  await page
    .getByRole('alertdialog', { name: 'Remove the award confirmation?' })
    .getByRole('button', { name: 'Remove confirmation' })
    .click();
  await expect(winner.getByText(NO_CONFIRMATION)).toBeVisible();
  expect(awardPoliciesOf(await held(viewer, draft.id))).toEqual(['RANDOM_TIE_BREAKING_POLICY']);

  await winner.getByRole('button', { name: 'Add a confirmation' }).click();
  await confirmationEditor.getByRole('button', { name: 'Add confirmation' }).click();
  await expect(confirmationEditor).toHaveCount(0);
  await expect(
    winner.getByText(await platformLineOf(viewer, draft.id, CONFIRMATION.type), { exact: true }),
  ).toBeVisible();
  expect(awardPoliciesOf(await held(viewer, draft.id))).toContain(
    'AWARD_CONFIRMATION_POLICY PT24H FAIL',
  );

  // The winner rule keeps its rule; only its name is the auctioneer's.
  await winner.getByRole('button', { name: 'Edit the winner rule’s name' }).click();
  const nameEditor = winner.getByRole('group', { name: 'Winner rule’s name' });
  await nameEditor.getByLabel('Name').fill('Highest bid wins');
  await nameEditor.getByRole('button', { name: 'Save name' }).click();
  await expect(winner.getByText('Highest bid wins', { exact: true })).toBeVisible();
  expect(winnerRuleNameOf(await held(viewer, draft.id))).toBe('Highest bid wins');

  // Without its tie rule a sealed auction is missing it again.
  await winner.getByRole('button', { name: 'Remove the tie rule' }).click();
  await page
    .getByRole('alertdialog', { name: 'Remove the tie rule?' })
    .getByRole('button', { name: 'Remove tie rule' })
    .click();
  await expect(winner.getByText('No tie rule is chosen.')).toBeVisible();
  await expect(findings(page).getByText(TIE_MISSING)).toBeVisible();
  expect(awardPoliciesOf(await held(viewer, draft.id))).toEqual([
    'AWARD_CONFIRMATION_POLICY PT24H FAIL',
  ]);
});

test('a tie rule left behind when a sealed auction is made open is said not to apply, and is deleted', async ({
  page,
  browseAs,
  seed,
}) => {
  const LEFT_BEHIND = 'Random Tie Breaking Policy does not apply to Open auctions, remove it';
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await makeSealed(viewer, draft.id);
  await setPostAuctionRules(viewer.api, draft.id, { policies: [RANDOM] });
  const { etag } = await getAuction(viewer.api, draft.id, []);
  await changeProtocol(viewer.api, draft.id, { ...SEALED.protocol, mechanism: 'OPEN' }, etag);
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);
  const winner = winnerSection(page);

  await expect(winner.getByText('A tie is broken at random')).toBeVisible();
  await expect(
    winner.getByText('Offers can’t tie in this auction: delete the tie rule.'),
  ).toBeVisible();
  await expect(findings(page).getByText(LEFT_BEHIND)).toBeVisible();
  // It is not changed into the other one: only deleted.
  await expect(winner.getByRole('button', { name: 'Change the tie rule' })).toHaveCount(0);

  await winner.getByRole('button', { name: 'Delete the tie rule' }).click();
  await page
    .getByRole('alertdialog', { name: 'Delete the tie rule?' })
    .getByRole('button', { name: 'Delete tie rule' })
    .click();

  await expect(winner.getByText('A tie is broken at random')).toHaveCount(0);
  await expect(page.getByText(LEFT_BEHIND)).toHaveCount(0);
  expect(awardPoliciesOf(await held(viewer, draft.id))).toEqual([]);
});

test('on a set phase a step of the winner is added, changed whole and deleted on its own; the answer to a missed deadline goes with the last mandatory step and is asked again, unanswered, with the next one', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, AWARD);

  // The first save: a mandatory payment, the answer to a missed deadline and a reminder.
  await addPayment(page, 72);
  await missedDeadline(page)
    .getByRole('radio', { name: /^I decide\./ })
    .click();
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();
  await saveAndGoOnToReview(page);
  const first = await held(viewer, draft.id);
  expect(winnerStepsOf(first)).toEqual(['POST_AUCTION_PAYMENT_STEP mandatory PT72H']);
  expect(answerOf(first)).toBe('AWAIT_DECISION');
  const payment = stepNameOf(first, 'POST_AUCTION_PAYMENT_STEP');

  await openSetup(page, draft.id, AWARD);
  const steps = stepsSection(page);
  const paymentLineOf = () => platformLineOf(viewer, draft.id, 'POST_AUCTION_PAYMENT_STEP');
  const paymentLine = await paymentLineOf();
  await expect(steps.getByText(paymentLine, { exact: true })).toBeVisible();

  // One more step, on its own: the platform places it before the payment.
  const bank = await startStep(page, 'Bank details');
  await setLength(bank, 'Deadline', 48);
  await bank.getByRole('button', { name: 'Add step' }).click();
  await expect(bank).toHaveCount(0);
  const bankLine = await platformLineOf(viewer, draft.id, 'BANK_DETAIL_FORM_STEP');
  await expect(steps.getByText(bankLine, { exact: true })).toBeVisible();
  const withBank = await held(viewer, draft.id);
  expect(winnerStepsOf(withBank)).toEqual([
    'BANK_DETAIL_FORM_STEP mandatory PT48H',
    'POST_AUCTION_PAYMENT_STEP mandatory PT72H',
  ]);
  const bankName = stepNameOf(withBank, 'BANK_DETAIL_FORM_STEP');
  // Bank details are asked once: they are not offered again.
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await expect(page.getByRole('menuitem', { name: 'Payment' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Bank details' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // The payment is changed whole, under its id.
  await steps.getByRole('button', { name: `Edit ${payment}` }).click();
  const editor = page.getByRole('group', { name: `Step: ${payment}` });
  await setLength(editor, 'Deadline', 96);
  await editor.getByRole('button', { name: 'Save step' }).click();
  await expect(editor).toHaveCount(0);
  // The row says the changed payment in the platform's line, never the one of before.
  const paymentLineChanged = await paymentLineOf();
  expect(paymentLineChanged).not.toBe(paymentLine);
  await expect(steps.getByText(paymentLineChanged, { exact: true })).toBeVisible();
  await expect(steps.getByText(paymentLine, { exact: true })).toHaveCount(0);
  expect(winnerStepsOf(await held(viewer, draft.id))).toEqual([
    'BANK_DETAIL_FORM_STEP mandatory PT48H',
    'POST_AUCTION_PAYMENT_STEP mandatory PT96H',
  ]);

  // A step is deleted after a question. A mandatory one is left: the answer stays.
  await steps.getByRole('button', { name: `Delete ${bankName}` }).click();
  const question = page.getByRole('alertdialog');
  await expect(question.getByText('The winner is no longer asked for it.')).toBeVisible();
  await question.getByRole('button', { name: 'Delete step' }).click();
  // While the question is open the screen behind it is hidden: only once it is gone is the
  // screen read again.
  await expect(question).toHaveCount(0);
  await expect(steps.getByText(bankLine, { exact: true })).toHaveCount(0);
  const withoutBank = await held(viewer, draft.id);
  expect(winnerStepsOf(withoutBank)).toEqual(['POST_AUCTION_PAYMENT_STEP mandatory PT96H']);
  expect(answerOf(withoutBank)).toBe('AWAIT_DECISION');
  await expect(missedDeadline(page).getByRole('radio', { name: /^I decide\./ })).toBeChecked();

  // The last mandatory step goes, and the answer with it: nothing asks about a missed deadline.
  await steps.getByRole('button', { name: `Delete ${payment}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete step' }).click();
  await expect(missedDeadline(page)).toHaveCount(0);
  await expect(
    steps.getByText('No steps: nothing is asked of the winner on the platform.'),
  ).toBeVisible();
  const withoutSteps = await held(viewer, draft.id);
  expect(winnerStepsOf(withoutSteps)).toEqual([]);
  expect(answerOf(withoutSteps)).toBeNull();

  // A mandatory step comes back: the question is asked again, with no answer chosen.
  await addPayment(page, 72);
  await expect(steps.getByRole('listitem')).toHaveCount(1);
  await expect(steps.getByText(await paymentLineOf(), { exact: true })).toBeVisible();
  await expect(missedDeadline(page).getByRole('radio')).toHaveCount(2);
  await expect(missedDeadline(page).getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(findings(page).getByText(ANSWER_MISSING)).toBeVisible();
  expect(answerOf(await held(viewer, draft.id))).toBeNull();

  await missedDeadline(page)
    .getByRole('radio', { name: /^The auction ends\./ })
    .click();
  await saveAndGoOnToReview(page);
  const answered = await held(viewer, draft.id);
  expect(winnerStepsOf(answered)).toEqual(['POST_AUCTION_PAYMENT_STEP mandatory PT72H']);
  expect(answerOf(answered)).toBe('END_AUCTION');
});
