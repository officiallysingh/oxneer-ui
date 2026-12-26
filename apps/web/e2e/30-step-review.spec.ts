/**
 * Confirming and rejecting what a participant submitted, on the real backend: each is saved and
 * survives a reload, the participant reads the rejection and its reason and is emailed it, a
 * step someone else acted on meanwhile says so, and who may not review is offered neither.
 */
import {
  cancelAuction,
  confirmStep,
  getParticipant,
  listParticipants,
  nameOf,
  type Participant,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import {
  auctionWithWorkedSteps,
  DEPOSIT_STEP_NAME,
  FORM_STEP_NAME,
  type AuctionWithWorkedSteps,
  type WorkedParticipant,
} from './30-detail';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

function peopleOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=people`;
}

function addressOfStep(auctionId: string, person: WorkedParticipant, stepId: string): string {
  return `${peopleOf(auctionId)}&participant=${person.participantId}&step=${stepId}`;
}

function detailOf(page: Page): Locator {
  return page.locator('[data-slot="participant-detail"]');
}

function stepOf(page: Page, name: string): Locator {
  return detailOf(page).getByRole('article', { name, exact: true });
}

/** The step's progress as the backend holds it, read as the auctioneer. */
async function progressOf(
  session: ApiSession,
  auctionId: string,
  person: WorkedParticipant,
  stepId: string,
) {
  const participant = await getParticipant(session.api, auctionId, person.participantId);
  const progress = participant.stepProgress?.find((step) => step.stepId === stepId);
  if (!progress) throw new Error('The participant has no such step.');
  return progress;
}

/** The participant's own record, as they read it themselves. */
async function ownRecordOf(person: WorkedParticipant, auctionId: string): Promise<Participant> {
  const answer = await person.user.session.api.GET('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auctionId } },
  });
  if (!answer.data) throw new Error('The participant could not read their own record.');
  return answer.data as Participant;
}

async function reviewerOf(administrator: ApiSession, name: string, permissions: string[]) {
  const role = await seedRole(administrator, {
    namePrefix: `test_review_${name}`,
    label: `Review ${name} of a test`,
    permissions: [P.auctions.read, P.participants.read, ...permissions],
  });
  return seedStaffUser(administrator, {
    namePrefix: `e2e_review${name}`,
    firstName: 'Staff',
    lastName: 'Reviewer',
    role,
  });
}

test('a reported deposit is confirmed from the review queue: it then counts, and stays so after a reload', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made: AuctionWithWorkedSteps = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { worked, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(`${peopleOf(made.auction.id)}&stepState=SUBMITTED`);

  // From the queue of what waits, the row opens on the step that waits.
  await page
    .locator('tr, article')
    .filter({ hasText: worked.user.username })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`step=${made.steps.deposit}`));
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit).toHaveAttribute('data-opened-on', 'true');
  const review = deposit.locator('[data-slot="step-review"]');
  await expect(review).toContainText('Waits for your confirmation.');
  await expect(detailOf(page).locator('[data-slot="offer-eligibility"]')).toContainText(
    'Not eligible yet',
  );

  await review.getByRole('button', { name: 'Confirm' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText(`Confirm “${DEPOSIT_STEP_NAME}” of Wanda Bidder?`);
  await expect(question).toContainText(
    'With every mandatory step completed, Wanda Bidder may make offers.',
  );
  // Asked first: nothing is confirmed by the first click.
  expect(
    nameOf(
      (await progressOf(auctioneer.session, made.auction.id, worked, made.steps.deposit)).state,
    ),
  ).toBe('SUBMITTED');
  await question.getByRole('button', { name: 'Confirm step' }).click();

  await expect(
    page.getByText(`“${DEPOSIT_STEP_NAME}” of Wanda Bidder is confirmed.`),
  ).toBeVisible();
  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit.locator('[data-slot="step-review"]')).toHaveCount(0);
  await expect(deposit.locator('[data-slot="step-history"]')).toContainText(
    `Confirmed by ${auctioneer.username}`,
  );
  await expect(detailOf(page).locator('[data-slot="offer-eligibility"]')).toContainText(
    'Eligible to make offers',
  );
  const saved = await progressOf(auctioneer.session, made.auction.id, worked, made.steps.deposit);
  expect(nameOf(saved.state)).toBe('COMPLETED');

  await page.reload();

  await expect(stepOf(page, DEPOSIT_STEP_NAME)).toHaveAttribute('data-state', 'COMPLETED');
  // Wanda has left the queue: one person's form still waits.
  await detailOf(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('tr, article').filter({ hasText: worked.user.username })).toHaveCount(
    0,
  );
  await expect(
    page
      .locator('tr, article')
      .filter({ hasText: made.waiting.user.username })
      .filter({ visible: true }),
  ).toBeVisible();
});

test('a form is rejected with a reason: the participant reads it on their step and is emailed it', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { waiting, auctioneer } = made;
  const reason = 'The registration certificate is not signed';
  await browseAs(auctioneer.session);
  await page.goto(addressOfStep(made.auction.id, waiting, made.steps.form));
  const form = stepOf(page, FORM_STEP_NAME);

  await form.getByRole('button', { name: 'Reject…' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(`Reject “${FORM_STEP_NAME}” of Wahid Bidder?`);
  // A step before the auction: rejecting ends nothing.
  await expect(dialog.locator('[data-slot="reject-warning"]')).toHaveCount(0);
  const send = dialog.getByRole('button', { name: 'Reject step' });
  const field = dialog.getByLabel('Reason');
  await expect(send).toBeDisabled();
  await field.fill('No');
  await field.blur();
  await expect(dialog.getByRole('alert')).toHaveText('A reason has 5 to 255 characters.');
  await expect(send).toBeDisabled();

  const inbox = inboxOf(waiting.user.emailId);
  await field.fill(`  ${reason}  `);
  await send.click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByText(`“${FORM_STEP_NAME}” of Wahid Bidder is rejected. They are emailed the reason.`),
  ).toBeVisible();
  await expect(form).toHaveAttribute('data-state', 'REJECTED');
  await expect(form.locator('[data-slot="rejection-reason"]')).toContainText(reason);
  await expect(form.locator('[data-slot="step-review"]')).toHaveCount(0);

  // As the participant, through the API: the step is theirs again, with the reason as it was meant.
  const own = await ownRecordOf(waiting, made.auction.id);
  const theirStep = own.stepProgress?.find((step) => step.stepId === made.steps.form);
  expect(theirStep && nameOf(theirStep.state)).toBe('REJECTED');
  expect(theirStep?.rejectionReason).toBe(reason);
  const mail = await inbox.next();
  expect(mail.text).toContain(reason);

  await page.reload();

  await expect(stepOf(page, FORM_STEP_NAME)).toHaveAttribute('data-state', 'REJECTED');
  await expect(stepOf(page, FORM_STEP_NAME).locator('[data-slot="step-history"]')).toContainText(
    `Rejected by ${auctioneer.username}`,
  );
});

test('a step a colleague confirmed under the open detail says so and shows what it is now', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const { worked, auctioneer } = made;
  await browseAs(auctioneer.session);
  await page.goto(addressOfStep(made.auction.id, worked, made.steps.deposit));
  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit.getByRole('button', { name: 'Reject…' })).toBeEnabled();

  // Someone else confirms it while this detail still offers both answers.
  await confirmStep(
    auctioneer.session.api,
    made.auction.id,
    worked.participantId,
    made.steps.deposit,
  );
  await deposit.getByRole('button', { name: 'Reject…' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByLabel('Reason').fill('The receipt is unreadable');
  await dialog.getByRole('button', { name: 'Reject step' }).click();

  await expect(
    page.getByText('Only a submitted step is confirmed or rejected, and this one is Completed'),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(deposit).toHaveAttribute('data-state', 'COMPLETED');
  await expect(deposit.locator('[data-slot="step-review"]')).toHaveCount(0);
  const kept = await progressOf(auctioneer.session, made.auction.id, worked, made.steps.deposit);
  expect(nameOf(kept.state)).toBe('COMPLETED');
});

test('confirming the payment the winner reported settles the auction, and the view shows it without a reload', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction, bidders] = await Promise.all([
    seed.auctioneer(),
    seed.auction('AWARDED'),
    seed.participants(),
  ]);
  // The winner is who the award opened a step for.
  const people = await listParticipants(auctioneer.session.api, auction.id, { size: 50 });
  const record = people.content.find((one) => one.stepProgress?.some((step) => step.awardId));
  const payment = record?.stepProgress?.find((step) => step.awardId);
  const winner = bidders.find((bidder) => bidder.username === record?.username);
  if (!record?.id || !payment || !winner) throw new Error('The awarded auction has no winner.');
  await winner.session.api.POST('/api/v1/auctions/{id}/participants/me/workflow', {
    params: { path: { id: auction.id } },
    body: {
      id: payment.stepId,
      type: 'POST_AUCTION_PAYMENT_STEP',
      reference: 'NEFT 7781',
      paidAt: new Date(Date.now() - 60_000).toISOString(),
      receiptBlobIds: [],
    },
  });
  await browseAs(auctioneer.session);
  const badge = page.locator(
    '[data-slot="auction-status-line"] [data-slot="auction-status-badge"]',
  );

  await page.goto(`${peopleOf(auction.id)}&participant=${record.id}&step=${payment.stepId}`);

  await expect(badge).toHaveAttribute('data-status', 'AWARDED');
  const step = stepOf(page, 'Winning amount');
  await expect(step.getByText('Winner’s step')).toBeVisible();
  await expect(step).toContainText('NEFT 7781');
  // Rejecting warns of what a missed deadline does here: this auction waits for the auctioneer.
  await step.getByRole('button', { name: 'Reject…' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.locator('[data-slot="reject-warning"]')).toHaveText(
    'If the deadline of this step has passed, the winner can’t submit it again: the auction stays awarded and waits for your decision.',
  );
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await step.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toContainText(
    'If it is the winner’s last mandatory step, the auction is settled.',
  );
  await dialog.getByRole('button', { name: 'Confirm step' }).click();

  await expect(step).toHaveAttribute('data-state', 'COMPLETED');
  await expect(badge).toHaveAttribute('data-status', 'SETTLED');
});

test('who may review confirms; who may only read sees that the step waits, without the two answers', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const [reader, reviewer] = await Promise.all([
    reviewerOf(seededAdministrator, 'reader', []),
    reviewerOf(seededAdministrator, 'reviewer', [P.participants.reviewSteps]),
  ]);
  const address = addressOfStep(made.auction.id, made.worked, made.steps.deposit);

  await browseAs(reader.session);
  await page.goto(address);
  // Without the setup the step is named by its kind.
  const asReader = stepOf(page, 'Payment before the auction');
  await expect(asReader.locator('[data-slot="step-review"]')).toHaveText(
    'Waits for an auctioneer’s confirmation.',
  );
  await expect(asReader.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
  await expect(asReader.getByRole('button', { name: 'Reject…' })).toHaveCount(0);

  await browseAs(reviewer.session);
  await page.goto(address);
  const asReviewer = stepOf(page, 'Payment before the auction');
  await asReviewer.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm step' }).click();

  await expect(asReviewer).toHaveAttribute('data-state', 'COMPLETED');
  const saved = await progressOf(
    made.auctioneer.session,
    made.auction.id,
    made.worked,
    made.steps.deposit,
  );
  expect(saved.history.at(-1)).toMatchObject({ actor: reviewer.username });
});

test('once the auction is cancelled a step that waited is shown as not confirmed, with why', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  await cancelAuction(
    made.auctioneer.session.api,
    made.auction.id,
    'Cancelled for a test of the steps',
  );
  await browseAs(made.auctioneer.session);

  await page.goto(addressOfStep(made.auction.id, made.worked, made.steps.deposit));

  const deposit = stepOf(page, DEPOSIT_STEP_NAME);
  await expect(deposit.locator('[data-slot="step-review-closed"]')).toHaveText(
    'Not confirmed. A step before the auction is confirmed or rejected only while the auction can be entered.',
  );
  await expect(deposit.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await expect(deposit.getByRole('button', { name: 'Reject…' })).toBeDisabled();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the two answers and the reject dialog fit the screen', async ({
    page,
    browseAs,
    seed,
    seededAdministrator,
  }) => {
    const made = await auctionWithWorkedSteps(seed, seededAdministrator);
    await browseAs(made.auctioneer.session);
    await page.goto(addressOfStep(made.auction.id, made.waiting, made.steps.form));
    const form = stepOf(page, FORM_STEP_NAME);

    await form.getByRole('button', { name: 'Reject…' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel('Reason').fill('The certificate is of another company');

    // The dialog flies in: it is measured once it stands.
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox();
        return box !== null && box.x >= 0 && box.x + box.width <= 390;
      })
      .toBe(true);
    await dialog.getByRole('button', { name: 'Reject step' }).click();
    await expect(form).toHaveAttribute('data-state', 'REJECTED');
  });
});
