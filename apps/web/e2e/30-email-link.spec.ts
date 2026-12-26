/**
 * The view opened from an auctioneer's email (ui-status C.6; guide, "Links in emails"), on the
 * real backend: the link of a real mail in the sink names the participant and the step, and its
 * address opens the participants with that person's detail on that step.
 *
 * A mail's link is `<frontend>/<Base64 of the path>`. The route that decodes it is track 40's
 * (T40-06), so the journey decodes the segment itself and opens the path the backend wrote.
 */
import type { Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { awardedAuction, WINNERS_STEP_NAME } from './30-award';
import { answerForm, auctionWithWorkedSteps, FORM_STEP_NAME } from './30-detail';
import { detailOf, progressOf, stepOf } from './30-detail-page';
import { expect, test } from './support/fixtures';
import { inboxOf, type Inbox, type Mail } from './support/mail';
import { seedRole, seedStaffUser } from './support/seed/users';

const WAIT_FOR_A_DEADLINE_MS = 40_000;
const A_STEP_THAT_NEVER_WAS = '000000000000000000000000';

/** The administration path a mail's link leads to, decoded as the app's own route would. */
function adminPathIn(mail: Mail): string | null {
  for (const link of mail.links) {
    const segment = decodeURIComponent(new URL(link).pathname.slice(1));
    const path = Buffer.from(segment, 'base64').toString('utf8');
    if (path.startsWith(`${ROUTES.admin}/auctions/`)) return path;
  }
  return null;
}

/**
 * The path of the next mail with this subject that names this participant. The worker's
 * auctioneer is named on every auction of the worker, so a mail of another one may come first.
 */
async function pathMailedFor(inbox: Inbox, subjectHas: string, participantId: string) {
  for (let read = 0; read < 10; read += 1) {
    const path = adminPathIn(await inbox.next(subjectHas));
    if (path?.includes(participantId)) return path;
  }
  throw new Error(`No mail "${subjectHas}" names the participant ${participantId}.`);
}

function viewOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view`;
}

/** The tab by its markup: under an open detail the page behind is hidden from roles. */
function participantsTab(page: Page) {
  return page.locator('[role="tablist"] [role="tab"]').filter({ hasText: 'Participants' });
}

test('the email that a step waits for confirmation leads to that step, where it is confirmed', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const inbox = inboxOf(made.auctioneer.emailId);
  // The participant whose form was rejected answers it again: it waits, and the auctioneers are told.
  await answerForm(made.rejected.user, made.auction.id, made.steps.form, 'Acme Traders Pvt Ltd');

  const path = await pathMailedFor(
    inbox,
    'waits for your confirmation',
    made.rejected.participantId,
  );
  expect(path).toBe(
    `${viewOf(made.auction.id)}?participant=${made.rejected.participantId}&step=${made.steps.form}`,
  );

  await browseAs(made.auctioneer.session);
  await page.goto(path);

  // The address names no tab: the participant it names opens the participants.
  await expect(participantsTab(page)).toHaveAttribute('data-state', 'active');
  await expect(detailOf(page).getByRole('heading', { name: 'Rehan Bidder' })).toBeAttached();
  const form = stepOf(page, FORM_STEP_NAME);
  await expect(form).toHaveAttribute('data-opened-on', 'true');
  await expect(form).toBeInViewport();
  await expect(form).toHaveAttribute('data-state', 'SUBMITTED');
  await expect(form.locator('[data-slot="step-form-answers"]')).toContainText(
    'Acme Traders Pvt Ltd',
  );

  await form.getByRole('button', { name: 'Confirm' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm step' }).click();
  await expect(form).toHaveAttribute('data-state', 'COMPLETED');
  const saved = await progressOf(
    made.auctioneer.session,
    made.auction.id,
    made.rejected,
    made.steps.form,
  );
  expect(saved.state && Object.keys(saved.state)[0]).toBe('COMPLETED');

  // The same address after a reload, and closing the detail stays on the participants.
  await page.reload();
  await expect(stepOf(page, FORM_STEP_NAME)).toHaveAttribute('data-opened-on', 'true');
  await detailOf(page).getByRole('button', { name: 'Close' }).click();
  await expect(detailOf(page)).toBeHidden();
  await expect(participantsTab(page)).toHaveAttribute('data-state', 'active');
  await expect(page).not.toHaveURL(/participant=/);
});

test('the email that the winner missed a step leads to the missed step', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(150_000);
  const made = await awardedAuction(seed, 'PT12S');
  const inbox = inboxOf(made.auctioneer.emailId);

  const path = await pathMailedFor(inbox, 'missed a step', made.participantId);
  expect(path).toBe(
    `${viewOf(made.auction.id)}?participant=${made.participantId}&step=${made.stepId}`,
  );

  await browseAs(made.auctioneer.session);
  await page.goto(path);

  await expect(participantsTab(page)).toHaveAttribute('data-state', 'active');
  const payment = stepOf(page, WINNERS_STEP_NAME);
  await expect(payment).toHaveAttribute('data-opened-on', 'true');
  await expect(payment.locator('[data-slot="step-missed"]')).toBeVisible({
    timeout: WAIT_FOR_A_DEADLINE_MS,
  });
  await expect(payment.getByRole('button', { name: 'Record a payment…' })).toBeEnabled();
  await expect(payment.getByRole('button', { name: 'End the auction…' })).toBeEnabled();
});

test('an address whose step is not one of the participant’s opens their detail and says so', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  await browseAs(made.auctioneer.session);

  await page.goto(
    `${viewOf(made.auction.id)}?participant=${made.worked.participantId}&step=${A_STEP_THAT_NEVER_WAS}`,
  );

  await expect(participantsTab(page)).toHaveAttribute('data-state', 'active');
  await expect(detailOf(page).locator('[data-slot="named-step-not-found"]')).toHaveText(
    'The step this address names is not one of Wanda Bidder’s steps. Their steps are shown as they stand.',
  );
  await expect(detailOf(page).locator('[data-slot="step-card"]')).toHaveCount(4);
  await expect(detailOf(page).locator('[data-opened-on="true"]')).toHaveCount(0);
});

test('who may not read the participants is told why the step of the address is not shown', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const made = await auctionWithWorkedSteps(seed, seededAdministrator);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_link_reader',
    label: 'Reader of auctions of a test',
    permissions: [P.auctions.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_linkreader',
    firstName: 'Staff',
    lastName: 'Reader',
    role,
  });
  await browseAs(reader.session);

  await page.goto(
    `${viewOf(made.auction.id)}?participant=${made.worked.participantId}&step=${made.steps.deposit}`,
  );

  await expect(page.locator('[data-slot="linked-step-not-shown"]')).toHaveText(
    'This address leads to a participant’s step. You don’t have the permission to read the participants of this auction.',
  );
  await expect(participantsTab(page)).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(detailOf(page)).toHaveCount(0);
});

test('nobody signed in: the address leads to the sign-in, which knows the view to come back to', async ({
  page,
  seed,
}) => {
  const auction = await seed.auction('PUBLISHED');

  await page.goto(`${viewOf(auction.id)}?participant=p1&step=s1`);

  await expect(page).toHaveURL(/\/sign-in\?/);
  // The guard of the administration (track 00's) keeps the path; see "Shared changes needed"
  // for the participant and the step it drops.
  expect(new URL(page.url()).searchParams.get('callbackUrl')).toContain(viewOf(auction.id));
});
