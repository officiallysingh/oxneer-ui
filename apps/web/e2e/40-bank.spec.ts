/**
 * The bank details step of the auction page (L.6): the participant gives one of their own bank
 * accounts, or adds one first; refunds go there. Each journey runs on the real backend, with an
 * auction and people of its own.
 */
import { changeOwnBankAccount, listBanks, removeOwnBankAccount } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  acceptTerms,
  auctionPagePath,
  giveBankAccounts,
  givenBankAccountOf,
  join,
  publishedAuctionWithSteps,
  stateOfStep,
  STEP_NAMES,
  stepDialog,
  stepIdsOf,
  stepRow,
} from './40-support';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import type { Seed } from './support/seed';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

const BANK_STEP = STEP_NAMES.bank;
const CHOICE = 'The account refunds go to';

/** An auction with a bank details step, and someone who takes part in it. */
async function participantOfBankAuction(seed: Seed, administrator: ApiSession, firstName: string) {
  const auction = await publishedAuctionWithSteps(seed, administrator);
  const participant = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName,
    lastName: 'Bank',
  });
  await join(participant.session, auction.id);
  await acceptTerms(participant.session, auction.id);
  const steps = await stepIdsOf(participant.session, auction.id);
  return { auction, participant, steps };
}

async function openBankStep(page: Page): Promise<Locator> {
  await stepRow(page, BANK_STEP).getByRole('button').first().click();
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('heading', { name: BANK_STEP })).toBeVisible();
  return dialog;
}

/** An account as the step names it: the bank and the last four digits of its number. */
const labelOf = (account: { bank: { name: string }; accountNo: string }) =>
  `${account.bank.name} •••• ${account.accountNo.slice(-4)}`;

test('someone without a bank account adds one inside the step, and gives it', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfBankAuction(
    seed,
    seededAdministrator,
    'Bina',
  );
  const [bank] = await listBanks(participant.session.api);
  const accountNo = `${Date.now()}`.slice(-12);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openBankStep(page);
  await expect(dialog).toContainText('Bank details · Optional');
  await expect(dialog).toContainText(
    'Refunds of what you pay in this auction go to the bank account you give here.',
  );
  await expect(dialog).toContainText('You have no bank account yet. Add one to do this step.');
  // With no account there is nothing to send yet.
  await expect(dialog.getByRole('button', { name: 'Use this account' })).toHaveCount(0);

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
  await expect(adding.getByRole('img', { name: 'The chosen cheque image' })).toBeVisible();
  await adding.getByRole('button', { name: 'Save account' }).click();

  // Back in the step: the new account is there and chosen, its number masked.
  await expect(adding).toBeHidden();
  const added = dialog.getByRole('radio', { name: `${bank!.name} •••• ${accountNo.slice(-4)}` });
  await expect(added).toBeChecked();
  await expect(dialog).not.toContainText(accountNo);

  await dialog.getByRole('button', { name: 'Use this account' }).click();

  await expect(dialog).toContainText('Done');
  await expect(dialog.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${bank!.name} •••• ${accountNo.slice(-4)} from you.`,
  );
  // The auction keeps the account as it was given, with its whole number.
  expect(await givenBankAccountOf(participant.session, auction.id)).toMatchObject({
    bankName: bank!.name,
    ifscCode: `${bank!.ifscPrefix}0123456`,
    accountNo,
  });
  expect(await stateOfStep(participant.session, auction.id, steps.bank)).toBe('COMPLETED');
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();
  await expect(stepRow(page, BANK_STEP)).toHaveAttribute('data-state', 'COMPLETED');
});

test('someone with accounts adds another inside the step: saving it does not give an account yet', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfBankAuction(
    seed,
    seededAdministrator,
    'Esha',
  );
  const [primary] = await giveBankAccounts(participant.session, 1);
  const [bank] = await listBanks(participant.session.api);
  const accountNo = `${Date.now()}`.slice(-12);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openBankStep(page);
  await expect(dialog.getByRole('radio', { name: labelOf(primary!) })).toBeChecked();
  await dialog.getByRole('button', { name: 'Add another account' }).click();
  const adding = page.getByRole('dialog', { name: 'Add bank account' });
  await adding.getByRole('textbox', { name: 'IFSC code' }).fill(`${bank!.ifscPrefix}0654321`);
  await adding.getByLabel(/^Account number/).fill(accountNo);
  await adding.getByLabel(/^Re-enter account number/).fill(accountNo);
  await adding.locator('#bank-cheque-file').setInputFiles({
    name: 'cheque.png',
    mimeType: 'image/png',
    buffer: Buffer.from(ONE_DOT_PNG.split(',')[1]!, 'base64'),
  });
  await expect(adding.getByRole('img', { name: 'The chosen cheque image' })).toBeVisible();
  await adding.getByRole('button', { name: 'Save account' }).click();
  await expect(adding).toBeHidden();

  // The new account is marked, and that is all: the step waits for "Use this account". Saving
  // an account must never give the auction the one that was marked before.
  const added = dialog.getByRole('radio', { name: `${bank!.name} •••• ${accountNo.slice(-4)}` });
  await expect(added).toBeChecked();
  await expect(dialog.getByRole('button', { name: 'Use this account' })).toBeEnabled();
  expect(await stateOfStep(participant.session, auction.id, steps.bank)).toBe('PENDING');
  expect(await givenBankAccountOf(participant.session, auction.id)).toBeNull();

  await dialog.getByRole('button', { name: 'Use this account' }).click();

  await expect(dialog).toContainText('Done');
  expect(await givenBankAccountOf(participant.session, auction.id)).toMatchObject({ accountNo });
});

test('with several accounts the primary one is offered first; another is given, and later changed', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant } = await participantOfBankAuction(seed, seededAdministrator, 'Dev');
  const [primary, second] = await giveBankAccounts(participant.session, 2);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openBankStep(page);
  const choices = dialog.getByRole('radiogroup', { name: CHOICE }).getByRole('radio');
  await expect(choices).toHaveCount(2);
  await expect(dialog.getByRole('radio', { name: labelOf(primary!) })).toBeChecked();

  await dialog.getByRole('radio', { name: labelOf(second!) }).click();
  await dialog.getByRole('button', { name: 'Use this account' }).click();

  await expect(dialog).toContainText('Done');
  expect((await givenBankAccountOf(participant.session, auction.id))?.id).toBe(second!.id);

  // Opened again after the page is loaded anew: the account given is named and chosen, and
  // there is nothing to save until another is chosen.
  await page.reload();
  const again = await openBankStep(page);
  await expect(again.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${labelOf(second!)} from you.`,
  );
  await expect(again.getByRole('radio', { name: labelOf(second!) })).toBeChecked();
  await expect(again.getByRole('button', { name: 'Save changes' })).toBeDisabled();

  await again.getByRole('radio', { name: labelOf(primary!) }).click();
  await again.getByRole('button', { name: 'Save changes' }).click();

  await expect(again.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${labelOf(primary!)} from you.`,
  );
  await expect(again.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  expect((await givenBankAccountOf(participant.session, auction.id))?.id).toBe(primary!.id);
});

test('an account edited in the profile keeps its earlier details in the auction until the step takes the new ones', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant } = await participantOfBankAuction(
    seed,
    seededAdministrator,
    'Esha',
  );
  const [account] = await giveBankAccounts(participant.session, 1);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  const dialog = await openBankStep(page);
  await dialog.getByRole('button', { name: 'Use this account' }).click();
  await expect(dialog).toContainText('Done');
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();

  const newNumber = `9${account!.accountNo.slice(1, -4)}7731`;
  await changeOwnBankAccount(participant.session.api, account!.id, { accountNo: newNumber });
  await page.reload();

  const after = await openBankStep(page);
  await expect(after.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${labelOf(account!)} from you.`,
  );
  await expect(after.locator('[data-slot="bank-given-changed"]')).toHaveText(
    'You changed this account in your profile since. The auction keeps the earlier details until you save the account here again.',
  );
  expect((await givenBankAccountOf(participant.session, auction.id))?.accountNo).toBe(
    account!.accountNo,
  );

  await after.getByRole('button', { name: 'Use the details as they are now' }).click();

  await expect(after.locator('[data-slot="bank-given-changed"]')).toHaveCount(0);
  await expect(after.locator('[data-slot="bank-given"]')).toContainText('•••• 7731');
  expect((await givenBankAccountOf(participant.session, auction.id))?.accountNo).toBe(newNumber);
});

test('an account removed from the profile stays with the auction, and another can be given', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant } = await participantOfBankAuction(
    seed,
    seededAdministrator,
    'Gita',
  );
  const [primary, second] = await giveBankAccounts(participant.session, 2);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  const dialog = await openBankStep(page);
  await dialog.getByRole('radio', { name: labelOf(second!) }).click();
  await dialog.getByRole('button', { name: 'Use this account' }).click();
  await expect(dialog).toContainText('Done');
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();

  await removeOwnBankAccount(participant.session.api, second!.id);
  await page.reload();

  const after = await openBankStep(page);
  await expect(after.locator('[data-slot="bank-given"]')).toContainText(
    `This auction has ${labelOf(second!)} from you.`,
  );
  await expect(after.locator('[data-slot="bank-given-removed"]')).toHaveText(
    'You removed this account from your profile since. The auction keeps its details until you give it another account.',
  );
  // The step is still done, with the account as it was given.
  await expect(after).toContainText('Done');
  expect((await givenBankAccountOf(participant.session, auction.id))?.id).toBe(second!.id);
  await expect(after.getByRole('radio')).toHaveCount(1);
  await expect(after.getByRole('radio', { name: labelOf(primary!) })).toBeChecked();

  // The one account left is marked in its place, and can be given as it stands.
  await after.getByRole('button', { name: 'Save changes' }).click();

  await expect(after.locator('[data-slot="bank-given-removed"]')).toHaveCount(0);
  expect((await givenBankAccountOf(participant.session, auction.id))?.id).toBe(primary!.id);
});

test('someone who does not take part reads what the step is for, and no account is asked of them', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openBankStep(page);

  await expect(dialog).toContainText(
    'Refunds of what you pay in this auction go to the bank account you give here.',
  );
  await expect(dialog).toContainText('You can do this step once you take part in the auction.');
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /account/i })).toHaveCount(0);
});

test('on a phone the accounts are chosen in a dialog no wider than the screen, and adding one opens above it', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { auction, participant } = await participantOfBankAuction(
    seed,
    seededAdministrator,
    'Hari',
  );
  const [primary] = await giveBankAccounts(participant.session, 3);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openBankStep(page);
  await expect(dialog.getByRole('radio', { name: labelOf(primary!) })).toBeChecked();
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await expect(dialog.getByRole('button', { name: 'Use this account' })).toBeInViewport({
    ratio: 1,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  await dialog.getByRole('button', { name: 'Add another account' }).click();
  const adding = page.getByRole('dialog', { name: 'Add bank account' });
  await expect(adding.getByRole('textbox', { name: 'IFSC code' })).toBeFocused();
  await adding.getByRole('button', { name: 'Cancel', exact: true }).click();

  // Closing the account's dialog leaves the step open, with its choice.
  await expect(adding).toBeHidden();
  await expect(dialog.getByRole('radio', { name: labelOf(primary!) })).toBeChecked();
});
