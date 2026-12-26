/**
 * The auctioneer's journey with one participant on the real backend, from the first click to the
 * last: a person is invited to an auction by invitation, accepts with the mailed code and reports
 * their deposit; the auctioneers are mailed that the step waits; the auctioneer follows the mail
 * to the step, reviews it and confirms it; the person may then make offers.
 *
 * What the participant does goes through the API: their screens are track 40's.
 */
import {
  addStep,
  getAuction,
  listAuctionSteps,
  listParticipants,
  nameOf,
  publishAuction,
  updateAuction,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { detailOf, progressOf, stepOf } from './30-detail-page';
import { pathMailedFor } from './30-mail';
import { acceptTerms, DEPOSIT, DEPOSIT_REFERENCE, DEPOSIT_STEP, reportDeposit } from './30-people';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import type { Seed, SeededAuction, SeededUser } from './support/seed';
import { seedInvitee } from './support/seed/invitations';

interface PrivateAuctionWithDeposit {
  auction: SeededAuction;
  auctioneer: SeededUser;
  termsStepId: string;
  depositStepId: string;
}

/** A published auction by invitation that asks for the terms and a deposit paid outside. */
async function privateAuctionWithDeposit(seed: Seed): Promise<PrivateAuctionWithDeposit> {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seed.auction('SCHEDULED')]);
  const { api } = auctioneer.session;
  const { etag } = await getAuction(api, auction.id, []);
  await updateAuction(api, auction.id, { accessibility: 'PRIVATE' }, etag);
  await addStep(api, auction.id, DEPOSIT_STEP);
  await publishAuction(api, auction.id, { type: 'AT_START' });

  const steps = await listAuctionSteps(api, auction.id);
  const idOf = (type: string) => steps.find((step) => nameOf(step.type) === type)?.id;
  const termsStepId = idOf('TNC_FORM_STEP');
  const depositStepId = idOf('PRE_AUCTION_PAYMENT_STEP');
  if (!termsStepId || !depositStepId) throw new Error('The auction lacks one of its two steps.');
  return { auction: { ...auction, status: 'PUBLISHED' }, auctioneer, termsStepId, depositStepId };
}

/** The invitee accepts the invitation with the code of their mail. */
async function acceptInvitation(invitee: SeededUser, auctionId: string, code: string) {
  const { error } = await invitee.session.api.POST('/api/v1/auctions/{id}/invitations/accept', {
    params: { path: { id: auctionId } },
    body: { code },
  });
  if (error) throw new Error(`Accepting the invitation was refused: ${JSON.stringify(error)}`);
}

/** The states of the invitee's own steps, as the backend tells the participant. */
async function ownStepStates(invitee: SeededUser, auctionId: string): Promise<string[]> {
  const { data, error } = await invitee.session.api.GET('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (error || !data) throw new Error(`The participation was not read: ${JSON.stringify(error)}`);
  return (data.stepProgress ?? []).map((progress) => nameOf(progress.state));
}

function inviteForm(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Invite people' });
}

/** A person in the list: a row on a desk, a card on a phone. */
function personShown(page: Page, user: SeededUser): Locator {
  return page
    .locator('tr, article')
    .filter({ hasText: `@${user.username}` })
    .filter({ visible: true });
}

function invitationOf(row: Locator): Locator {
  return row.locator('[data-slot="invitation-status"]');
}

test('a person is invited, accepts and reports their deposit; the auctioneer follows the mail to the step and confirms it', async ({
  page,
  browseAs,
  seed,
}) => {
  const [{ auction, auctioneer, termsStepId, depositStepId }, invitee] = await Promise.all([
    privateAuctionWithDeposit(seed),
    seedInvitee('Jaya'),
  ]);
  await browseAs(auctioneer.session);

  // ── The auctioneer invites ────────────────────────────────────────────────
  await page.goto(`${ROUTES.admin}/auctions/${auction.id}/view`);
  await page.getByRole('tab', { name: 'Participants' }).click();
  await expect(page.getByText('No participants yet').filter({ visible: true })).toBeVisible();

  const toInvitee = inboxOf(invitee.emailId);
  await page.getByRole('button', { name: 'Invite people' }).filter({ visible: true }).click();
  await inviteForm(page).getByRole('combobox', { name: 'Whom to invite' }).fill(invitee.username);
  await page.getByRole('option').filter({ hasText: invitee.username }).click();
  await inviteForm(page).getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText('Invitation sent to Jaya Invitee')).toBeVisible();
  await inviteForm(page).getByRole('button', { name: 'Done' }).click();

  const row = personShown(page, invitee);
  await expect(invitationOf(row)).toHaveAttribute('data-status', 'INVITED');

  // ── The invitee accepts with the mailed code and does both steps ─────────
  const code = codeIn(await toInvitee.next());
  const toAuctioneers = inboxOf(auctioneer.emailId);
  await acceptInvitation(invitee, auction.id, code);
  await acceptTerms(invitee.session, auction.id, termsStepId);
  await reportDeposit(invitee.session, auction.id, depositStepId);

  // ── The auctioneers are mailed that the deposit waits; the mail leads to the step ──
  await page.reload();
  await expect(invitationOf(personShown(page, invitee))).toHaveAttribute('data-status', 'ACCEPTED');
  const found = await listParticipants(auctioneer.session.api, auction.id, {
    phrases: [invitee.username],
  });
  const participantId = found.content[0]?.id;
  if (!participantId) throw new Error(`${invitee.username} is not among the participants.`);

  const path = await pathMailedFor(toAuctioneers, 'waits for your confirmation', participantId);
  await page.goto(path);

  const deposit = stepOf(page, DEPOSIT);
  await expect(deposit).toHaveAttribute('data-opened-on', 'true');
  await expect(deposit).toHaveAttribute('data-state', 'SUBMITTED');
  await expect(deposit).toContainText(DEPOSIT_REFERENCE);
  await expect(detailOf(page).locator('[data-slot="offer-eligibility"]')).toContainText(
    'Not eligible yet',
  );

  // ── The auctioneer confirms ───────────────────────────────────────────────
  await deposit.getByRole('button', { name: 'Confirm' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText(`Confirm “${DEPOSIT}” of Jaya Invitee?`);
  await question.getByRole('button', { name: 'Confirm step' }).click();

  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit.locator('[data-slot="step-history"]')).toContainText(
    `Confirmed by ${auctioneer.username}`,
  );
  await expect(detailOf(page).locator('[data-slot="offer-eligibility"]')).toContainText(
    'Eligible to make offers',
  );

  // The backend holds it, for the auctioneer and for the participant.
  const saved = await progressOf(auctioneer.session, auction.id, { participantId }, depositStepId);
  expect(nameOf(saved.state)).toBe('COMPLETED');
  expect(await ownStepStates(invitee, auction.id)).toEqual(['COMPLETED', 'COMPLETED']);

  // ── And it stays: after a reload nothing waits for a review ──────────────
  await page.reload();
  await expect(stepOf(page, DEPOSIT)).toHaveAttribute('data-state', 'COMPLETED');
  await detailOf(page).getByRole('button', { name: 'Close' }).click();
  await expect(personShown(page, invitee)).toBeVisible();
  await page.getByRole('tab', { name: /Waiting for review/ }).click();
  await expect(personShown(page, invitee)).toHaveCount(0);
});
