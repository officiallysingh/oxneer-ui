/**
 * The whole way of a participant on the real backend (T40-13): they find a public auction on the
 * home page, join it and complete its steps one after the other in the step dialog, until the
 * page says they are ready to bid. What the auctioneer does on the way (confirming the form,
 * entering the deposit paid outside the platform) is done through the API: those screens are
 * the admin's.
 */
import { listBanks } from '@oxneer/api';

import {
  actionPanel,
  auctionPagePath,
  cardOf,
  confirmStep,
  FORM_ANSWERS,
  ownParticipantIdOf,
  publishedAuctionWithSteps,
  recordDepositFor,
  searchGridFor,
  stateOfStep,
  STEP_NAMES,
  stepDialog,
  stepIdsOf,
  stepRow,
  stepsLeft,
} from './40-support';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import { seedParticipant } from './support/seed/users';

test('a participant finds a public auction, joins it and completes its steps until they are ready to bid', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  test.setTimeout(120_000);
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const { session: auctioneer } = await seed.auctioneer();
  const bidder = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName: 'Jaya',
    lastName: 'Joiner',
  });
  const [bank] = await listBanks(bidder.session.api);
  const accountNo = `${Date.now()}`.slice(-12);
  await browseAs(bidder.session);

  // They find the auction among those anyone may see, and open it.
  await page.goto('/');
  await searchGridFor(page, auction.title);
  await cardOf(page, auction.title).click();
  await expect(page).toHaveURL(new RegExp(`${auctionPagePath(auction.id)}$`));

  // They join; the page then says what is left: the terms, the form and the deposit.
  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');
  await panel.getByRole('button', { name: 'Join auction' }).click();
  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  await expect(stepsLeft(page)).toHaveText('3 steps left before you can bid.');

  // "Complete the steps" opens the first of them, the terms.
  await panel.getByRole('button', { name: 'Complete the steps' }).click();
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.terms })).toBeVisible();
  await dialog.getByRole('button', { name: 'I accept' }).click();
  await expect(dialog).toContainText('Done');

  // The form the auctioneer checks: sent, it waits for them.
  await dialog.getByRole('button', { name: `Next: ${STEP_NAMES.profile}` }).click();
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.profile })).toBeVisible();
  await dialog.getByLabel(/^Company/).fill(FORM_ANSWERS.company);
  await dialog.getByLabel(/^Staff/).fill(`${FORM_ANSWERS.staff}`);
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(dialog).toContainText('Waiting for the auctioneer');

  // The deposit waits for the form's confirmation, so the dialog leads on to what can be done
  // now: the optional form, then the bank account, added inside its step.
  await dialog.getByRole('button', { name: `Next: ${STEP_NAMES.company}` }).click();
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.company })).toBeVisible();
  await dialog.getByLabel(/^Company/).fill(FORM_ANSWERS.company);
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(dialog).toContainText('Done');

  await dialog.getByRole('button', { name: `Next: ${STEP_NAMES.bank}` }).click();
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.bank })).toBeVisible();
  await dialog.getByRole('button', { name: 'Add a bank account' }).click();
  const adding = page.getByRole('dialog', { name: 'Add bank account' });
  await adding.getByRole('textbox', { name: 'IFSC code' }).fill(`${bank!.ifscPrefix}0123456`);
  await adding.getByLabel(/^Account number/).fill(accountNo);
  await adding.getByLabel(/^Re-enter account number/).fill(accountNo);
  await adding.locator('#bank-cheque-file').setInputFiles({
    name: 'cheque.png',
    mimeType: 'image/png',
    buffer: Buffer.from(ONE_DOT_PNG.split(',')[1]!, 'base64'),
  });
  await adding.getByRole('button', { name: 'Save account' }).click();
  await expect(adding).toBeHidden();
  await dialog.getByRole('button', { name: 'Use this account' }).click();
  await expect(dialog.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${bank!.name} •••• ${accountNo.slice(-4)} from you.`,
  );
  // Nothing is left that they can do now: the dialog leads nowhere.
  await expect(dialog.getByRole('button', { name: /^Next:/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(stepsLeft(page)).toHaveText(
    '1 step left before you can bid. 1 more waits for the auctioneer.',
  );
  await expect(stepRow(page, STEP_NAMES.deposit)).toContainText(
    `Complete “${STEP_NAMES.profile}” before making this payment.`,
  );

  // The auctioneer confirms the form. The page reads the record again by itself, and the
  // deposit opens: what is due, and that it is paid to the auctioneer.
  const steps = await stepIdsOf(bidder.session, auction.id);
  const participantId = await ownParticipantIdOf(bidder.session, auction.id);
  const ofBidder = (stepId: string) => ({ auctionId: auction.id, participantId, stepId });
  await confirmStep(auctioneer, ofBidder(steps.profile));
  await expect(stepsLeft(page)).toHaveText('1 step left before you can bid.', { timeout: 45_000 });
  await panel.getByRole('button', { name: 'Complete the steps' }).click();
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.deposit })).toBeVisible();
  await expect(dialog.locator('[data-slot="payment-sum"]')).toHaveText('To pay₹500.00');
  await expect(dialog.locator('[data-slot="payment-not-here"]')).toContainText(
    'Reporting a payment on this page is not available yet.',
  );
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();

  // The auctioneer enters the deposit paid at their office, and the person is ready.
  await recordDepositFor(auctioneer, ofBidder(steps.deposit), 'Receipt 0042');

  await expect(stepsLeft(page)).toHaveText('You’re ready to bid.', { timeout: 45_000 });
  await expect(panel).toHaveAttribute('data-state', 'READY');
  await expect(stepRow(page, STEP_NAMES.terms)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRow(page, STEP_NAMES.bank)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRow(page, STEP_NAMES.deposit)).toHaveAttribute('data-state', 'COMPLETED');

  // The deposit reads as paid, with what the auctioneer entered; and the backend agrees.
  await stepRow(page, STEP_NAMES.deposit)
    .getByRole('button', { name: /^Change/ })
    .click();
  await expect(dialog.locator('[data-slot="payment-sum"]')).toHaveText('Paid₹500.00');
  await expect(dialog.locator('[data-slot="payment-made"]')).toContainText(
    'Reference: Receipt 0042',
  );
  await expect(dialog.locator('[data-slot="payment-change-not-here"]')).toContainText(
    'Correcting a payment on this page is not available yet.',
  );
  expect(await stateOfStep(bidder.session, auction.id, steps.deposit)).toBe('COMPLETED');
  expect(await stateOfStep(bidder.session, auction.id, steps.company)).toBe('COMPLETED');
});
