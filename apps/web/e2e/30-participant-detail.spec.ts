/**
 * The detail of one participant, on the real backend: every step with its state, what was given
 * on it (the terms, a form's answers with its file, the refund account with its cheque, a
 * reported payment with its receipt), its files and its history; opened from the list and from
 * an address that names the participant and a step; and what a reader without the setup and
 * without users' bank details sees.
 */
import { changeOwnBankAccount, listOwnBankAccounts, removeOwnBankAccount } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { addressOfDetail, detailOf, peopleOf, stepOf } from './30-detail-page';
import {
  auctionWithWorkedSteps,
  BANK_STEP_NAME,
  CERTIFICATE_NAME,
  COMPANY,
  DEPOSIT_REFERENCE,
  DEPOSIT_STEP_NAME,
  EMPLOYEES,
  FORM_STEP_NAME,
  HELPED_REFERENCE,
  RECEIPT_NAME,
  REJECTED_BECAUSE,
} from './30-detail';
import { expect, test } from './support/fixtures';
import type { SeededUser } from './support/seed';
import { seedPrivateAuctionWithInvitation } from './support/seed/invitations';
import { seedRole, seedStaffUser } from './support/seed/users';

const TERMS_STEP_NAME = 'Terms and Conditions';

/** A person in the list: a row on a desk, a card on a phone. */
function personShown(page: Page, user: SeededUser): Locator {
  return page.locator('tr, article').filter({ hasText: user.username }).filter({ visible: true });
}

test('a row opens the participant’s detail: each step with its state, what was given, its files and its history', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { worked, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(made.auction.id));

  await personShown(page, worked.user).click();

  const detail = detailOf(page);
  await expect(detail).toBeVisible();
  await expect(detail.getByRole('heading', { name: 'Wanda Bidder' })).toBeAttached();
  await expect(detail.getByText(worked.user.emailId)).toBeVisible();
  // The address names who is open: a reload and a link show the same.
  await expect(page).toHaveURL(new RegExp(`participant=${worked.participantId}`));
  await expect(detail.getByRole('article')).toHaveText([
    new RegExp(TERMS_STEP_NAME),
    new RegExp(FORM_STEP_NAME),
    new RegExp(BANK_STEP_NAME),
    new RegExp(DEPOSIT_STEP_NAME),
  ]);

  const terms = stepOf(page, TERMS_STEP_NAME);
  await expect(terms).toHaveAttribute('data-state', 'COMPLETED');
  await expect(terms).toContainText('Accepted the terms and conditions.');
  await expect(terms.getByText('Mandatory')).toBeVisible();

  // The form's answers by the form's own labels, the file among them; the auctioneer's approval in the history.
  const form = stepOf(page, FORM_STEP_NAME);
  await expect(form).toHaveAttribute('data-state', 'COMPLETED');
  const answers = form.locator('[data-slot="step-form-answers"]');
  await expect(answers).toContainText('Company');
  await expect(answers).toContainText(COMPANY);
  await expect(answers).toContainText(String(EMPLOYEES));
  await expect(answers).toContainText(CERTIFICATE_NAME);
  const history = form.locator('[data-slot="step-history"]');
  await expect(history).toContainText(`Submitted by ${worked.user.username}`);
  await expect(history).toContainText(`Confirmed by ${auctioneer.username}`);

  // The refund account as it was given, and its cancelled cheque from the profile.
  const bank = stepOf(page, BANK_STEP_NAME);
  await expect(bank.getByText('Optional')).toBeVisible();
  await expect(bank.locator('[data-slot="refund-account"]')).toContainText('AUBL0001234');
  await expect(bank.locator('[data-slot="refund-account"]')).toContainText('50100012341234');
  await bank.getByRole('button', { name: 'View cancelled cheque' }).click();
  const cheque = page.getByRole('dialog', { name: 'Cancelled cheque' });
  await expect(cheque.getByRole('img', { name: /Cancelled cheque of/ })).toBeVisible();
  await expect(cheque.locator('[data-slot="cheque-warning"]')).toHaveCount(0);
  await cheque.getByRole('button', { name: 'Close' }).click();
  await expect(cheque).toBeHidden();

  // The deposit the participant reported: it waits, with its reference and the receipt to open.
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit).toHaveAttribute('data-state', 'SUBMITTED');
  await expect(deposit).toContainText('Waits for your confirmation.');
  await expect(deposit).toContainText(DEPOSIT_REFERENCE);
  const receipts = deposit.locator('[data-slot="step-files"]');
  await expect(receipts).toContainText(RECEIPT_NAME);
  await expect(receipts).toContainText(`Uploaded by ${worked.user.username}`);
  await expect(receipts).not.toContainText('not submitted');

  // Closing the sheet takes the participant out of the address.
  await detail.getByRole('button', { name: 'Close' }).click();
  await expect(detail).toBeHidden();
  await expect(page).not.toHaveURL(/participant=/);
  await expect(page).toHaveURL(/tab=people/);
});

test('the keyboard opens a row’s detail with Enter and closes it with Escape', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  await browseAs(made.auctioneer.session);
  await page.goto(peopleOf(made.auction.id));
  const row = page.getByRole('row').filter({ hasText: `@${made.worked.user.username}` });

  await row.focus();
  await expect(row).toBeFocused();
  await page.keyboard.press('Enter');

  const detail = detailOf(page);
  await expect(detail).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`participant=${made.worked.participantId}`));
  // The sheet takes the focus: the keys go to it, not to the page behind.
  expect(await detail.evaluate((sheet) => sheet.contains(document.activeElement))).toBe(true);

  await page.keyboard.press('Escape');

  await expect(detail).toBeHidden();
  await expect(page).not.toHaveURL(/participant=/);
});

test('the cheque is the profile’s as it is now: an account changed since is warned of, a deleted one has none', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const own = made.worked.user.session.api;
  const [account] = await listOwnBankAccounts(own);
  if (!account) throw new Error('The participant has no bank account.');
  await browseAs(made.auctioneer.session);
  await page.goto(addressOfDetail(made.auction.id, made.worked, made.steps.bank));
  const bank = stepOf(page, BANK_STEP_NAME);
  const cheque = page.getByRole('dialog', { name: 'Cancelled cheque' });
  const openCheque = () => bank.getByRole('button', { name: 'View cancelled cheque' }).click();
  const closeCheque = async () => {
    await cheque.getByRole('button', { name: 'Close' }).click();
    await expect(cheque).toBeHidden();
  };

  // The participant corrects the account number in their profile after the step was done.
  await changeOwnBankAccount(own, account.id, { accountNo: '60200098769876' });
  await openCheque();

  await expect(cheque.locator('[data-slot="cheque-warning"]')).toContainText(
    'The participant has changed this account in their profile since',
  );
  await expect(cheque.getByRole('img', { name: /Cancelled cheque of/ })).toBeVisible();
  // The account as it was given stands.
  await closeCheque();
  await expect(bank.locator('[data-slot="refund-account"]')).toContainText('50100012341234');

  await removeOwnBankAccount(own, account.id);
  await openCheque();

  await expect(cheque.locator('[data-slot="cheque-gone"]')).toContainText(
    'The participant has deleted this account from their profile',
  );
  await expect(cheque.getByRole('img')).toHaveCount(0);
  await closeCheque();
  await expect(bank.locator('[data-slot="refund-account"]')).toContainText('50100012341234');
});

test('an address that names a participant and a step opens the detail on that step, also after a reload', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  await browseAs(made.auctioneer.session);

  await page.goto(addressOfDetail(made.auction.id, made.rejected, made.steps.form));

  const form = stepOf(page, FORM_STEP_NAME);
  await expect(form).toBeVisible();
  await expect(form).toHaveAttribute('data-opened-on', 'true');
  await expect(form).toBeInViewport();
  await expect(stepOf(page, TERMS_STEP_NAME)).not.toHaveAttribute('data-opened-on', 'true');
  // What the auctioneer wrote when rejecting, on the step and in its history.
  await expect(form).toHaveAttribute('data-state', 'REJECTED');
  await expect(form.locator('[data-slot="rejection-reason"]')).toContainText(REJECTED_BECAUSE);
  await expect(form.locator('[data-slot="step-history"]')).toContainText(
    `Rejected by ${made.auctioneer.username}`,
  );
  // A step still to be done says by when; the answers that were rejected stay readable.
  await expect(form.locator('[data-slot="step-due"]')).toContainText(
    'Due before the entry closes on',
  );
  await expect(form.locator('[data-slot="step-form-answers"]')).toContainText('Acme');

  await page.reload();

  await expect(stepOf(page, FORM_STEP_NAME)).toHaveAttribute('data-opened-on', 'true');
  await expect(detailOf(page).getByRole('heading', { name: 'Rehan Bidder' })).toBeAttached();
});

test('what the auctioneer did in the participant’s place says so, on the step and in its history', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  await browseAs(made.auctioneer.session);

  await page.goto(addressOfDetail(made.auction.id, made.helped));

  const form = stepOf(page, FORM_STEP_NAME);
  await expect(form.locator('[data-slot="done-for-them"]')).toContainText(
    /Done for the participant\s*on \d/,
  );
  await expect(form.locator('[data-slot="step-history"]')).toContainText(
    `Completed for the participant by ${made.auctioneer.username}`,
  );
  await expect(form.locator('[data-slot="step-form-answers"]')).toContainText('Hema Handlooms');
  // The participant's own acceptance of the terms carries no tag.
  await expect(stepOf(page, TERMS_STEP_NAME).locator('[data-slot="done-for-them"]')).toHaveCount(0);

  // A deposit recorded without a receipt says that none was uploaded.
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit).toContainText(HELPED_REFERENCE);
  await expect(deposit.locator('[data-slot="step-files"]')).toContainText(
    'No receipt was uploaded.',
  );

  // The optional step nobody did is still open, with its due time and nothing given.
  const bank = stepOf(page, BANK_STEP_NAME);
  await expect(bank).toHaveAttribute('data-state', 'PENDING');
  await expect(bank.locator('[data-slot="step-due"]')).toBeVisible();
  await expect(bank.locator('[data-slot="refund-account"]')).toHaveCount(0);
});

test('someone who has not accepted their invitation shows the steps as they stand, and says so', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, invitee } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));

  await personShown(page, invitee).click();

  const detail = detailOf(page);
  await expect(detail.locator('[data-slot="not-taking-part"]')).toContainText(
    'Has not accepted the invitation yet',
  );
  await expect(detail.locator('[data-slot="invitation-status"]')).toContainText('Invited');
  const steps = detail.getByRole('article');
  await expect(steps).not.toHaveCount(0);
  for (const step of await steps.all()) {
    await expect(step).toHaveAttribute('data-state', 'PENDING');
  }
});

test('a reader without the setup and without users’ bank details sees the steps by their kind, and no account', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_detail_reader',
    label: 'Detail reader of a test',
    permissions: [P.auctions.read, P.participants.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_detailreader',
    firstName: 'Staff',
    lastName: 'Reader',
    role,
  });
  await browseAs(reader.session);

  await page.goto(addressOfDetail(made.auction.id, made.worked));

  const detail = detailOf(page);
  await expect(detail.getByRole('heading', { name: 'Wanda Bidder' })).toBeAttached();
  // The names the auctioneer gave the steps are the setup's: without it a step is named by its kind.
  await expect(stepOf(page, 'Participation form')).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepOf(page, FORM_STEP_NAME)).toHaveCount(0);
  await expect(detail.getByText('Mandatory')).toHaveCount(0);
  // The answers are the participant's record and the form's questions come with them.
  await expect(stepOf(page, 'Participation form')).toContainText(COMPANY);
  const bank = stepOf(page, 'Refund account');
  await expect(bank.locator('[data-slot="refund-account"]')).toContainText(
    'A refund account was given.',
  );
  await expect(bank).not.toContainText('50100012341234');
  await expect(bank.getByRole('button', { name: 'View cancelled cheque' })).toHaveCount(0);
  // The payment's reference and receipts are the participant's record: readable.
  await expect(stepOf(page, 'Payment before the auction')).toContainText(DEPOSIT_REFERENCE);
});

test('an address that names nobody of the auction says that the participant was not found', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seed.auction('PUBLISHED')]);
  await browseAs(auctioneer.session);

  // The auction's own id is nobody's participant id.
  await page.goto(`${peopleOf(auction.id)}&participant=${auction.id}`);

  const detail = detailOf(page);
  await expect(detail).toContainText('This participant was not found');
  await detail.getByRole('button', { name: 'Close' }).click();
  await expect(page).not.toHaveURL(/participant=/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a card’s name opens the detail, which fits the screen', async ({
    page,
    browseAs,
    seed,
    seededAdministrator,
  }) => {
    const made = await auctionWithWorkedSteps(seed, seededAdministrator);
    await browseAs(made.auctioneer.session);
    await page.goto(peopleOf(made.auction.id));

    await page.getByRole('button', { name: 'Open the details of Wanda Bidder' }).click();

    const detail = detailOf(page);
    await expect(stepOf(page, DEPOSIT_STEP_NAME)).toContainText(DEPOSIT_REFERENCE);
    await expect(stepOf(page, FORM_STEP_NAME)).toContainText(COMPANY);
    const overflow = await detail.evaluate((sheet) => {
      const scroller = sheet.querySelector('.overflow-y-auto');
      return scroller ? scroller.scrollWidth - scroller.clientWidth : -1;
    });
    expect(overflow).toBe(0);
  });
});
