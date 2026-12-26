/**
 * The auctioneer's own work on a participant's step, on the real backend: a form filled in and a
 * payment made outside the platform recorded in their place, a report changed, an optional step
 * skipped, an account chosen, an unused upload deleted, and a missed deadline of a winner decided
 * either way. Each is read back from the backend.
 */
import { listFiles, filesOfParticipantStep, nameOf } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { awardedAuction, WINNERS_STEP_NAME } from './30-award';
import {
  auctionWithWorkedSteps,
  BANK_STEP_NAME,
  DEPOSIT_REFERENCE,
  DEPOSIT_STEP_NAME,
  FORM_STEP_NAME,
  RECEIPT_NAME,
} from './30-detail';
import { addressOfDetail, detailOf, progressOf, stepOf } from './30-detail-page';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import { ONE_DOT_PNG } from './support/pictures';
import { statusOfSeeded } from './support/seed/auctions';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const WAIT_FOR_A_DEADLINE_MS = 40_000;

/** The dialog a step is completed or changed in. */
function entryOf(page: Page): Locator {
  return page.locator('[data-slot="act-entry"]');
}

function statusBadgeOf(page: Page): Locator {
  return page.locator('[data-slot="auction-status-line"] [data-slot="auction-status-badge"]');
}

/** Picks today in the "Paid on" field: the day's first minute, which has passed. */
async function payToday(page: Page): Promise<void> {
  await entryOf(page).locator('[data-slot="date-time-picker"]').click();
  await page.locator('[data-slot="calendar"] [data-today="true"] button').click();
  // Only the picker closes: the dialog under it stays.
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-slot="calendar"]')).toBeHidden();
}

async function uploadReceipt(page: Page, name: string): Promise<void> {
  const picture = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');
  await entryOf(page)
    .locator('input[type="file"]')
    .setInputFiles({ name, mimeType: 'image/png', buffer: picture });
  await expect(entryOf(page).locator('[data-slot="receipt"]')).toContainText(name);
}

async function staffWith(administrator: ApiSession, name: string, permissions: string[]) {
  const role = await seedRole(administrator, {
    namePrefix: `test_act_${name}`,
    label: `Act ${name} of a test`,
    permissions: [P.auctions.read, P.participants.read, ...permissions],
  });
  return seedStaffUser(administrator, {
    namePrefix: `e2e_act${name}`,
    firstName: 'Staff',
    lastName: 'Helper',
    role,
  });
}

test('a form is filled in and a payment made outside the platform recorded for a participant: both are completed at once, and stay so after a reload', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { rejected, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, rejected, made.steps.deposit));
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  const form = stepOf(page, FORM_STEP_NAME);
  const entry = entryOf(page);

  // A payment asks for its reference and its time before anything is sent.
  await deposit.getByRole('button', { name: 'Record a payment…' }).click();
  await expect(entry).toContainText('Record a payment made outside the platform');
  await expect(entry).toContainText(`For “${DEPOSIT_STEP_NAME}” of Rehan Bidder.`);
  await entry.getByRole('button', { name: 'Record payment' }).click();
  await expect(entry).toContainText('Give the reference of the payment');
  await expect(entry).toContainText('Say when the payment was made.');

  // It waits for the mandatory form before it: the backend says so, and the entry stays.
  await entry.getByLabel('Reference').fill('  Cheque 004512  ');
  await payToday(page);
  await entry.getByRole('button', { name: 'Record payment' }).click();
  await expect(entry).toContainText(`Complete ${FORM_STEP_NAME} before making this payment`);
  await expect(entry.getByLabel('Reference')).toHaveValue('  Cheque 004512  ');
  const before = await progressOf(
    auctioneer.session,
    made.auction.id,
    rejected,
    made.steps.deposit,
  );
  expect(nameOf(before.state)).toBe('PENDING');
  await entry.getByRole('button', { name: 'Cancel' }).click();
  await expect(entry).toBeHidden();

  // The form that was rejected, filled in for them: it opens with what they answered.
  await form.getByRole('button', { name: 'Fill in for them…' }).click();
  await expect(entry).toContainText(`Fill in “${FORM_STEP_NAME}” for Rehan Bidder`);
  await expect(entry.getByLabel('Company')).not.toHaveValue('');
  await entry.getByLabel('Company').fill('Rehan Works Pvt Ltd');
  await entry.getByRole('button', { name: 'Complete step' }).click();
  await expect(entry).toBeHidden();
  await expect(form).toHaveAttribute('data-state', 'COMPLETED');
  await expect(form.locator('[data-slot="done-for-them"]')).toBeVisible();
  await expect(form.locator('[data-slot="step-form-answers"]')).toContainText(
    'Rehan Works Pvt Ltd',
  );

  // Now the payment is taken, with its receipt.
  const inbox = inboxOf(rejected.user.emailId);
  await deposit.getByRole('button', { name: 'Record a payment…' }).click();
  await entry.getByLabel('Reference').fill('  Cheque 004512  ');
  await payToday(page);
  await uploadReceipt(page, 'counter-receipt.png');
  await entry.getByRole('button', { name: 'Record payment' }).click();
  await expect(entry).toBeHidden();
  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit).toContainText('Cheque 004512');
  await expect(deposit.locator('[data-slot="done-for-them"]')).toBeVisible();
  await expect(deposit.locator('[data-slot="step-files"]')).toContainText('counter-receipt.png');
  await expect(deposit.getByRole('button', { name: 'Record a payment…' })).toHaveCount(0);
  await expect(deposit.getByRole('button', { name: 'Change…' })).toBeVisible();

  const after = await progressOf(auctioneer.session, made.auction.id, rejected, made.steps.deposit);
  expect(nameOf(after.state)).toBe('COMPLETED');
  expect(after.doneOnBehalfAt).toBeTruthy();
  expect(after.evidence).toMatchObject({ type: 'OFFLINE_PAYMENT', reference: 'Cheque 004512' });
  expect(after.evidence?.type === 'OFFLINE_PAYMENT' && after.evidence.receipts).toHaveLength(1);
  expect(after.history.at(-1)).toMatchObject({ onBehalf: true });

  const mail = await inbox.next('The auctioneer worked on a step for you');
  expect(mail.text).toContain('Cheque 004512');

  await page.reload();
  await expect(stepOf(page, DEPOSIT_STEP_NAME)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepOf(page, FORM_STEP_NAME)).toHaveAttribute('data-state', 'COMPLETED');
});

test('what a participant reported is changed in their place: the dialog opens with the report, and the step is completed without a confirmation', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { worked, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, worked, made.steps.deposit));
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit).toHaveAttribute('data-state', 'SUBMITTED');

  await deposit.getByRole('button', { name: 'Change…' }).click();
  const entry = entryOf(page);
  await expect(entry).toContainText(`Change “${DEPOSIT_STEP_NAME}” of Wanda Bidder`);
  await expect(entry).toContainText('the step is completed without a separate confirmation');
  await expect(entry.getByLabel('Reference')).toHaveValue(DEPOSIT_REFERENCE);
  await expect(entry.locator('[data-slot="receipt"]')).toContainText(RECEIPT_NAME);
  await expect(entry.locator('[data-slot="date-time-picker"]')).not.toContainText('Pick date');

  await entry.getByLabel('Reference').fill('UTR 402911837465, corrected');
  await entry.getByRole('button', { name: 'Save change' }).click();
  await expect(entry).toBeHidden();
  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit).toContainText('UTR 402911837465, corrected');
  await expect(deposit.locator('[data-slot="step-review"]')).toHaveCount(0);

  const after = await progressOf(auctioneer.session, made.auction.id, worked, made.steps.deposit);
  expect(nameOf(after.state)).toBe('COMPLETED');
  expect(after.evidence).toMatchObject({ reference: 'UTR 402911837465, corrected' });
  // The receipt the participant reported stays named.
  expect(after.evidence?.type === 'OFFLINE_PAYMENT' && after.evidence.receipts).toHaveLength(1);
});

test('an optional step is skipped for a participant, and an account is chosen among the ones they saved', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { waiting, worked, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, waiting, made.steps.bank));
  const account = stepOf(page, BANK_STEP_NAME);
  const entry = entryOf(page);

  // Someone who saved no account: nothing to choose, and nobody adds one for them.
  await account.getByRole('button', { name: 'Choose their account…' }).click();
  await expect(entry.locator('[data-slot="no-accounts"]')).toContainText(
    'Wahid Bidder has saved no bank account.',
  );
  await expect(entry.getByRole('button', { name: 'Complete step' })).toBeDisabled();
  await entry.getByRole('button', { name: 'Cancel' }).click();

  await account.getByRole('button', { name: 'Skip for them' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText(`Skip “${BANK_STEP_NAME}” for Wahid Bidder?`);
  await expect(question).toContainText('It can still be completed later');
  const unasked = await progressOf(auctioneer.session, made.auction.id, waiting, made.steps.bank);
  expect(nameOf(unasked.state)).toBe('PENDING');
  await question.getByRole('button', { name: 'Skip step' }).click();
  await expect(account).toHaveAttribute('data-state', 'SKIPPED');
  await expect(account.getByRole('button', { name: 'Skip for them' })).toHaveCount(0);
  await expect(account.getByRole('button', { name: 'Choose their account…' })).toBeVisible();
  const skipped = await progressOf(auctioneer.session, made.auction.id, waiting, made.steps.bank);
  expect(nameOf(skipped.state)).toBe('SKIPPED');
  expect(skipped.doneOnBehalfAt).toBeTruthy();

  // Someone who gave an account themselves: it is the one chosen when the dialog opens.
  await page.goto(addressOfDetail(made.auction.id, worked, made.steps.bank));
  await stepOf(page, BANK_STEP_NAME).getByRole('button', { name: 'Change…' }).click();
  const choice = entry.getByRole('radiogroup', { name: 'Refund account' });
  await expect(choice.getByRole('radio')).toHaveCount(1);
  await expect(choice.getByRole('radio')).toBeChecked();
  await entry.getByRole('button', { name: 'Save change' }).click();
  await expect(entry).toBeHidden();
  await expect(stepOf(page, BANK_STEP_NAME).locator('[data-slot="done-for-them"]')).toBeVisible();
  const chosen = await progressOf(auctioneer.session, made.auction.id, worked, made.steps.bank);
  expect(chosen.doneOnBehalfAt).toBeTruthy();
  expect(nameOf(chosen.state)).toBe('COMPLETED');
});

test('a receipt that was uploaded and never used is deleted from the step', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { helped, auctioneer } = made;
  const place = filesOfParticipantStep(made.auction.id, helped.participantId, made.steps.deposit);
  await browseAs(auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, helped, made.steps.deposit));
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);

  // Uploaded in the dialog, which is then left without saving.
  await deposit.getByRole('button', { name: 'Change…' }).click();
  await uploadReceipt(page, 'wrong-receipt.png');
  await entryOf(page).getByRole('button', { name: 'Cancel' }).click();
  const files = deposit.locator('[data-slot="step-files"]');
  await expect(files).toContainText('wrong-receipt.png');
  await expect(files).toContainText('not submitted');
  expect(await listFiles(auctioneer.session.api, place)).toHaveLength(1);

  await files.getByRole('button', { name: 'Delete wrong-receipt.png' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(files).not.toContainText('wrong-receipt.png');
  expect(await listFiles(auctioneer.session.api, place)).toHaveLength(0);
});

test('a winner’s missed deadline: the auctioneer ends the auction, which is then unfulfilled without a reload', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(150_000);
  const made = await awardedAuction(seed, 'PT12S');
  await browseAs(made.auctioneer.session);
  // On the overview, with nobody's detail open: the view itself says that a step was missed
  // once the backend calls it so, and leads to the step.
  await page.goto(`${ROUTES.admin}/auctions/${made.auction.id}/view`);
  await expect(statusBadgeOf(page)).toHaveAttribute('data-status', 'AWARDED');
  const notice = page.locator('[data-slot="missed-steps"]');
  await expect(notice).toContainText(
    'The winner missed “Winning amount”, and the auction waits for a decision',
    { timeout: WAIT_FOR_A_DEADLINE_MS },
  );
  await notice.getByRole('link', { name: 'Open the step' }).click();

  const payment = stepOf(page, WINNERS_STEP_NAME);
  const missed = payment.locator('[data-slot="step-missed"]');
  await expect(missed).toContainText(
    'The winner missed this step, and the auction waits for a decision',
  );
  await expect(payment).toContainText('Deadline missed');
  await expect(payment.locator('[data-slot="step-due"]')).toContainText('Due by');

  await payment.getByRole('button', { name: 'End the auction…' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('End this auction as unfulfilled?');
  await expect(question).toContainText('Bela Bidder missed “Winning amount”.');
  const end = question.getByRole('button', { name: 'End auction' });
  await expect(end).toBeDisabled();
  await question.getByRole('textbox').fill(made.auction.title);
  expect(await statusOfSeeded(made.auctioneer.session, made.auction.id)).toBe('AWARDED');
  await end.click();

  // Well under the view's own poll of 30 seconds: the change must show by the read the action asks for.
  await expect(statusBadgeOf(page)).toHaveAttribute('data-status', 'UNFULFILLED', {
    timeout: 8_000,
  });
  await expect(missed).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  await expect(payment.getByRole('button')).toHaveCount(0);
  expect(await statusOfSeeded(made.auctioneer.session, made.auction.id)).toBe('UNFULFILLED');
});

test('a winner’s missed deadline: the payment they made outside the platform is recorded, which keeps the award and settles the auction', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(150_000);
  const made = await awardedAuction(seed, 'PT12S');
  await browseAs(made.auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, made, made.stepId));
  const payment = stepOf(page, WINNERS_STEP_NAME);
  await expect(payment.locator('[data-slot="step-missed"]')).toBeVisible({
    timeout: WAIT_FOR_A_DEADLINE_MS,
  });

  await payment.getByRole('button', { name: 'Record a payment…' }).click();
  const entry = entryOf(page);
  await entry.getByLabel('Reference').fill('Cash, receipt 77');
  await payToday(page);
  await entry.getByRole('button', { name: 'Record payment' }).click();
  await expect(entry).toBeHidden();

  // Well under the view's own poll of 30 seconds: the change must show by the read the action asks for.
  await expect(statusBadgeOf(page)).toHaveAttribute('data-status', 'SETTLED', { timeout: 8_000 });
  await expect(payment).toHaveAttribute('data-state', 'COMPLETED');
  await expect(payment.locator('[data-slot="step-missed"]')).toHaveCount(0);
  expect(await statusOfSeeded(made.auctioneer.session, made.auction.id)).toBe('SETTLED');
});

test('who may only review is offered nothing to do in a participant’s place; who may only update steps is offered that, and no review', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const [reviewer, helper] = await Promise.all([
    staffWith(seededAdministrator, 'reviewer', [P.participants.reviewSteps]),
    staffWith(seededAdministrator, 'helper', [P.participants.updateSteps, P.auctionWorkflow.read]),
  ]);

  await browseAs(reviewer.session);
  await page.goto(addressOfDetail(made.auction.id, made.waiting, made.steps.deposit));
  // Without the auction's setup a step is named by its kind.
  const formByKind = stepOf(page, 'Participation form');
  await expect(formByKind.getByRole('button', { name: 'Confirm' })).toBeVisible();
  await expect(detailOf(page).locator('[data-slot="act-for-participant"]')).toHaveCount(0);

  await browseAs(helper.session);
  await page.goto(addressOfDetail(made.auction.id, made.waiting, made.steps.bank));
  const account = stepOf(page, BANK_STEP_NAME);
  await expect(account.getByRole('button', { name: 'Choose their account…' })).toBeEnabled();
  await expect(account.getByRole('button', { name: 'Skip for them' })).toBeEnabled();
  // The form waits for a review this viewer can't give, but they may change what it holds.
  const form = stepOf(page, FORM_STEP_NAME);
  await expect(form.locator('[data-slot="step-review"]')).toContainText(
    'Waits for an auctioneer’s confirmation.',
  );
  await expect(form.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Change…' })).toBeEnabled();
  await expect(
    stepOf(page, DEPOSIT_STEP_NAME).getByRole('button', { name: 'Record a payment…' }),
  ).toBeEnabled();
  // The terms are the participant's own: nothing is offered on them.
  const terms = stepOf(page, 'Terms and Conditions');
  await expect(terms.locator('[data-slot="act-for-participant"]')).toHaveCount(0);

  // The permission to update steps brings the reading of the participant's accounts along.
  await account.getByRole('button', { name: 'Choose their account…' }).click();
  await expect(entryOf(page).locator('[data-slot="no-accounts"]')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a payment is recorded in a dialog that fits the screen', async ({
    page,
    browseAs,
    seed,
    seededAdministrator,
  }) => {
    const made = await auctionWithWorkedSteps(seed, seededAdministrator);
    await browseAs(made.auctioneer.session);
    await page.goto(addressOfDetail(made.auction.id, made.helped, made.steps.deposit));
    const deposit = stepOf(page, DEPOSIT_STEP_NAME);

    await deposit.getByRole('button', { name: 'Change…' }).click();
    const entry = entryOf(page);
    // The dialog flies in: it is measured once it stands.
    await expect
      .poll(async () => {
        const box = await entry.boundingBox();
        return box !== null && box.x >= 0 && box.x + box.width <= 390;
      })
      .toBe(true);
    await entry.getByLabel('Reference').fill('Cash receipt 118, counted again');
    await entry.getByRole('button', { name: 'Save change' }).click();
    await expect(entry).toBeHidden();
    await expect(deposit).toContainText('Cash receipt 118, counted again');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
