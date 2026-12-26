/**
 * The steps checklist of the auction page (L): what each step is to the person who looks, on an
 * auction that asks for a step of every kind. Every state is made on the real backend, by the
 * calls a participant and an auctioneer make.
 */
import {
  actionPanel,
  auctionPagePath,
  BANK_STEP_DEADLINE_MS,
  confirmStep,
  FORM_ANSWERS,
  join,
  publishedAuctionWithSteps,
  recordDepositFor,
  rejectStep,
  sendStep,
  skipStepFor,
  STEP_NAMES,
  stepIdsOf,
  stepRow,
  stepRows,
  stepsLeft,
} from './40-support';
import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';

/** A participant of this spec's own. */
const newParticipant = (firstName: string) =>
  seedParticipant({ namePrefix: 'e2e_bidder', firstName, lastName: 'Steps' });

/** The poll of a participant's record (`POLL.steps`), and a little more. */
const WITHIN_THE_NEXT_READ = { timeout: 40_000 };

test('someone who has not joined reads the steps, until when each is due, and has nothing to do', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);

  await page.goto(auctionPagePath(auction.id));

  // In the auctioneer's order, each with what it is and what the auctioneer wrote about it.
  await expect(stepRows(page)).toHaveCount(5);
  const names = Object.values(STEP_NAMES);
  for (const [index, name] of names.entries()) {
    await expect(stepRows(page).nth(index)).toContainText(name);
  }
  await expect(stepRow(page, STEP_NAMES.profile)).toContainText('Participation form · Required');
  await expect(stepRow(page, STEP_NAMES.profile)).toContainText(
    'The auctioneer checks what you give here.',
  );
  await expect(stepRow(page, STEP_NAMES.bank)).toContainText('Bank details · Optional');
  await expect(stepRow(page, STEP_NAMES.deposit)).toContainText('Payment · Required');

  // A step is due when the entry closes, here the start; one with a deadline that long before it.
  const dueOf = (name: string) => stepRow(page, name).locator('[data-slot="step-due"] time');
  const start = Date.parse(auction.startTime);
  expect(Date.parse((await dueOf(STEP_NAMES.terms).getAttribute('datetime')) ?? '')).toBe(start);
  expect(Date.parse((await dueOf(STEP_NAMES.bank).getAttribute('datetime')) ?? '')).toBe(
    start - BANK_STEP_DEADLINE_MS,
  );

  // Nobody's progress, nothing to skip, nothing said of what is left: each step can be looked at.
  await expect(page.locator('[data-slot="auction-step"][data-state]')).toHaveCount(0);
  const buttons = page.locator('[data-slot="auction-steps"]').getByRole('button');
  await expect(buttons).toHaveCount(5);
  await expect(buttons.filter({ hasText: 'View' })).toHaveCount(5);
  await expect(stepsLeft(page)).toHaveCount(0);
});

test('a participant reads how far they are with each step, skips an optional one, and what is left', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const participant = await newParticipant('Mira');
  await join(participant.session, auction.id);
  const steps = await stepIdsOf(participant.session, auction.id);
  await browseAs(participant.session);

  await page.goto(auctionPagePath(auction.id));

  // Joined: every step is theirs to do, and three of them stand before the first bid.
  await expect(page.locator('[data-slot="auction-step"][data-state="PENDING"]')).toHaveCount(5);
  await expect(stepsLeft(page)).toHaveText('3 steps left before you can bid.');
  // The deposit waits for the mandatory steps before it, and names them; not the optional ones.
  await expect(stepRow(page, STEP_NAMES.deposit).locator('[data-slot="step-closed"]')).toHaveText(
    'Complete “Terms and Conditions” and “Who is bidding” before making this payment.',
  );

  // Only the optional steps can be skipped. Skipping one says that it can still be done.
  const section = page.locator('[data-slot="auction-steps"]');
  await expect(section.getByRole('button', { name: /^Skip / })).toHaveCount(2);
  await section.getByRole('button', { name: `Skip “${STEP_NAMES.bank}”` }).click();
  await expect(page.getByText('Step skipped. You can still complete it.')).toBeVisible();
  await expect(stepRow(page, STEP_NAMES.bank)).toHaveAttribute('data-state', 'SKIPPED');
  await expect(stepRow(page, STEP_NAMES.bank)).toContainText('Skipped');
  await expect(section.getByRole('button', { name: /^Skip / })).toHaveCount(1);
  // An optional step does not count: three are still left.
  await expect(stepsLeft(page)).toHaveText('3 steps left before you can bid.');

  // The terms accepted, the profile sent for the auctioneer's approval.
  await sendStep(participant.session, auction.id, { id: steps.terms, type: 'TNC_FORM_STEP' });
  await sendStep(participant.session, auction.id, {
    id: steps.profile,
    type: 'PARTICIPATION_FORM_STEP',
    answers: FORM_ANSWERS,
  });
  await page.reload();

  await expect(stepRow(page, STEP_NAMES.terms)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRow(page, STEP_NAMES.terms)).toContainText('Done');
  // A step that is done names no due time any more.
  await expect(stepRow(page, STEP_NAMES.terms).locator('[data-slot="step-due"]')).toHaveCount(0);
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'SUBMITTED');
  await expect(stepRow(page, STEP_NAMES.profile)).toContainText('Waiting for the auctioneer');
  // A step that waits for the auctioneer is not done yet: it still stands before the deposit.
  await expect(stepRow(page, STEP_NAMES.deposit).locator('[data-slot="step-closed"]')).toHaveText(
    'Complete “Who is bidding” before making this payment.',
  );
  await expect(stepsLeft(page)).toHaveText(
    '1 step left before you can bid. 1 more waits for the auctioneer.',
  );
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'STEPS_OPEN');
});

test('the auctioneer’s work on a step shows on the open page: a rejection with its reason, a step entered for the participant', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  test.setTimeout(150_000);
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const { session: auctioneer } = await seed.auctioneer();
  const participant = await newParticipant('Noor');
  const participantId = await join(participant.session, auction.id);
  const steps = await stepIdsOf(participant.session, auction.id);
  const profile = { auctionId: auction.id, participantId, stepId: steps.profile };
  const deposit = { auctionId: auction.id, participantId, stepId: steps.deposit };
  await sendStep(participant.session, auction.id, { id: steps.terms, type: 'TNC_FORM_STEP' });
  const answers = {
    id: steps.profile,
    type: 'PARTICIPATION_FORM_STEP',
    answers: FORM_ANSWERS,
  } as const;
  await sendStep(participant.session, auction.id, answers);
  await browseAs(participant.session);

  await page.goto(auctionPagePath(auction.id));
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'SUBMITTED');

  // Rejected under the page: it reads the record again within half a minute, with no reload.
  await rejectStep(auctioneer, profile, 'Please give your company’s registration number');
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute(
    'data-state',
    'REJECTED',
    WITHIN_THE_NEXT_READ,
  );
  await expect(
    stepRow(page, STEP_NAMES.profile).locator('[data-slot="step-rejection"]'),
  ).toHaveText('Please give your company’s registration number');
  await expect(stepsLeft(page)).toHaveText('2 steps left before you can bid.');

  // Sent again and confirmed; the deposit, paid at the office, is entered by the auctioneer.
  await sendStep(participant.session, auction.id, answers);
  await confirmStep(auctioneer, profile);
  await recordDepositFor(auctioneer, deposit, 'Cheque 004512');
  await page.reload();

  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(
    stepRow(page, STEP_NAMES.profile).locator('[data-slot="step-rejection"]'),
  ).toHaveCount(0);
  const enteredForThem = stepRow(page, STEP_NAMES.deposit);
  await expect(enteredForThem).toHaveAttribute('data-state', 'COMPLETED');
  await expect(enteredForThem.locator('[data-slot="step-done-for-you"]')).toContainText(
    'Entered by the auctioneer on',
  );
  await expect(enteredForThem.locator('[data-slot="step-done-for-you"]')).toContainText(
    'Please check it.',
  );
  // What the participant did themselves carries no such mark.
  await expect(page.locator('[data-slot="step-done-for-you"]')).toHaveCount(1);
  // Every mandatory step is completed: they can bid once the auction starts.
  await expect(stepsLeft(page)).toHaveText('You’re ready to bid.');
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'READY');
});

test('a skip the backend refuses is said in its sentence, and the page shows what the step has become', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const { session: auctioneer } = await seed.auctioneer();
  const participant = await newParticipant('Omar');
  const participantId = await join(participant.session, auction.id);
  const steps = await stepIdsOf(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  const skip = page.getByRole('button', { name: `Skip “${STEP_NAMES.company}”` });
  await expect(skip).toBeVisible();

  // The auctioneer skips it for them while the page still offers "Skip".
  await skipStepFor(auctioneer, { auctionId: auction.id, participantId, stepId: steps.company });
  await skip.click();

  await expect(page.getByText('This step is already skipped')).toBeVisible();
  const row = stepRow(page, STEP_NAMES.company);
  await expect(row).toHaveAttribute('data-state', 'SKIPPED');
  await expect(row.locator('[data-slot="step-done-for-you"]')).toContainText(
    'Skipped for you by the auctioneer on',
  );
  await expect(skip).toHaveCount(0);
});

test('the winner of an awarded auction reads the steps after it as theirs, with their due time; the others as the winner’s', async ({
  page,
  seed,
  browseAs,
}) => {
  const auctions = await seed.auctionsToRead();
  const [outbid, winner] = await seed.participants();
  const after = (name: string) => page.getByRole('heading', { name });

  await browseAs(winner.session);
  await page.goto(auctionPagePath(auctions.AWARDED.id));
  await expect(after('After the auction, for you as the winner')).toBeVisible();
  const price = stepRow(page, 'Winning amount');
  await expect(price).toHaveAttribute('data-state', 'PENDING');
  await expect(price).toContainText('Payment · Required');
  // The seed gives the winner 72 hours from the award; the backend names the instant.
  const dueAt = Date.parse(
    (await price.locator('[data-slot="step-due"] time').getAttribute('datetime')) ?? '',
  );
  expect(dueAt).toBeGreaterThan(Date.now() + 48 * 3_600_000);
  expect(dueAt).toBeLessThan(Date.now() + 73 * 3_600_000);
  await expect(page.locator('[data-slot="auction-steps"]')).toContainText(
    'If the winner misses a deadline, the auctioneer decides',
  );
  // The steps before the auction are closed: what was done is shown, nothing is offered.
  await expect(stepRow(page, 'Terms and Conditions')).toHaveAttribute('data-state', 'COMPLETED');
  const stepButtons = page.locator('[data-slot="auction-steps"]').getByRole('button');
  await expect(
    stepButtons.filter({ hasNotText: 'View' }).filter({ hasNotText: 'Complete' }),
  ).toHaveCount(0);
  await expect(stepRow(page, 'Terms and Conditions').getByRole('button')).toHaveText('View');
  await expect(stepRow(page, 'Winning amount').getByRole('button')).toHaveText('Complete');
  await expect(stepsLeft(page)).toHaveCount(0);

  await browseAs(outbid.session);
  await page.goto(auctionPagePath(auctions.AWARDED.id));
  await expect(after('After the auction, for the winner')).toBeVisible();
  await expect(stepRow(page, 'Winning amount')).not.toHaveAttribute('data-state');
  await expect(stepRow(page, 'Winning amount').locator('[data-slot="step-due"]')).toHaveCount(0);
});

test('on a phone the checklist is no wider than the screen', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const participant = await newParticipant('Pia');
  await join(participant.session, auction.id);
  const steps = await stepIdsOf(participant.session, auction.id);
  await sendStep(participant.session, auction.id, { id: steps.terms, type: 'TNC_FORM_STEP' });
  await browseAs(participant.session);

  await page.goto(auctionPagePath(auction.id));
  await expect(stepRows(page)).toHaveCount(5);
  await expect(stepsLeft(page)).toBeVisible();

  const widerBy = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(widerBy).toBe(0);
});
