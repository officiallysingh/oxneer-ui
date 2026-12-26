/**
 * Where the links of the backend's emails land (Q.1, Q.4, C.6). Each journey follows a link out
 * of a mail the real backend sent, read from the mail sink, at this run's own address.
 */
import type { Page } from '@playwright/test';

import { fillSignIn } from './10-support';
import {
  acceptTerms,
  auctionPagePath,
  FORM_ANSWERS,
  join,
  publishedAuctionWithSteps,
  rejectStep,
  sendStep,
  stepIdsOf,
  stepRow,
  STEP_NAMES,
} from './40-support';
import { expect, test } from './support/fixtures';
import { inboxOf, onThisApp, type Mail } from './support/mail';
import type { Seed } from './support/seed';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

const OPENING = '[data-slot="email-link-opening"]';
const DAMAGED = '[data-slot="email-link-damaged"]';

/** The link of a mail that is written as Base64 of a path: the one a person is meant to follow. */
function linkOf(mail: Mail): string {
  const link = mail.links.find((address) => new URL(address).pathname.length > 20);
  if (!link) throw new Error(`The mail "${mail.subject}" to ${mail.to} carries no link to follow.`);
  return onThisApp(link);
}

/**
 * A participant who sent the form the auctioneer checks, and had it rejected: the auctioneer got
 * a mail about the step that waits, the participant one about the rejection.
 */
async function mailsAboutAStep(seed: Seed, seededAdministrator: ApiSession) {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const auctioneer = await seed.auctioneer();
  const bidder = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName: 'Lina',
    lastName: 'Linked',
  });
  const toAuctioneer = inboxOf(auctioneer.emailId);
  const toBidder = inboxOf(bidder.emailId);

  const participantId = await join(bidder.session, auction.id);
  await acceptTerms(bidder.session, auction.id);
  const steps = await stepIdsOf(bidder.session, auction.id);
  await sendStep(bidder.session, auction.id, {
    id: steps.profile,
    type: 'PARTICIPATION_FORM_STEP',
    answers: { ...FORM_ANSWERS },
  });
  const waits = await toAuctioneer.next('waits for your confirmation');
  const step = { auctionId: auction.id, participantId, stepId: steps.profile };
  await rejectStep(auctioneer.session, step, 'Please give the registration number');
  const rejected = await toBidder.next('was rejected');

  return { auction, auctioneer, bidder, step, waits, rejected };
}

const onAuctionPage = (page: Page, auctionId: string) =>
  expect(page).toHaveURL(new RegExp(`${auctionPagePath(auctionId)}$`));

test('the link of a participant’s mail opens the auction’s page for who is signed in', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, bidder, rejected } = await mailsAboutAStep(seed, seededAdministrator);
  await browseAs(bidder.session);

  await page.goto(linkOf(rejected));

  await onAuctionPage(page, auction.id);
  await expect(page.getByRole('heading', { level: 1, name: auction.title })).toBeVisible();
  // The page they land on is theirs: the step the mail is about, with the auctioneer's reason.
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'REJECTED');
  await expect(stepRow(page, STEP_NAMES.profile)).toContainText(
    'Please give the registration number',
  );
});

test('someone who is not signed in signs in first, and is taken on to the auction', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const { auction, bidder, rejected } = await mailsAboutAStep(seed, seededAdministrator);

  await page.goto(linkOf(rejected));

  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/);
  expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(auctionPagePath(auction.id));
  await fillSignIn(page, bidder.username, bidder.password);

  await onAuctionPage(page, auction.id);
  await expect(stepRow(page, STEP_NAMES.profile)).toHaveAttribute('data-state', 'REJECTED');
});

test('the link of an auctioneer’s mail opens the auction’s administration view on the participant’s step', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, auctioneer, step, waits } = await mailsAboutAStep(seed, seededAdministrator);
  await browseAs(auctioneer.session);

  await page.goto(linkOf(waits));

  await expect(page).toHaveURL(
    new RegExp(
      `/admin/auctions/${auction.id}/view\\?participant=${step.participantId}&step=${step.stepId}$`,
    ),
  );
  await expect(page.locator(OPENING)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: auction.title }).first()).toBeVisible();
});

test('a participant who follows an auctioneer’s link is told it is for the auction’s staff, and is taken nowhere', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { bidder, waits } = await mailsAboutAStep(seed, seededAdministrator);
  await browseAs(bidder.session);
  const link = linkOf(waits);

  await page.goto(link);

  const told = page.locator('[data-slot="email-link-no-access"]');
  await expect(told).toContainText('This link is for the auction’s staff');
  await expect(told).toContainText(
    `You are signed in as ${bidder.username}, who has no access to the administration.`,
  );
  await expect(page).toHaveURL(new RegExp(`${link.replaceAll('+', '\\+')}$`));
});

test('a link that was cut off says so and changes nothing; the way back to the auctions is offered', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const { rejected } = await mailsAboutAStep(seed, seededAdministrator);
  const cutOff = linkOf(rejected).slice(0, 14);

  await page.goto(cutOff);

  await expect(page.locator(DAMAGED)).toContainText('This link doesn’t work');
  await expect(page.locator(DAMAGED)).toContainText(
    'Open it again from the email, or copy its whole address.',
  );
  await expect(page).toHaveURL(new RegExp(`${cutOff}$`));
  await page.locator(DAMAGED).getByRole('link', { name: 'Browse auctions' }).click();
  await expect(page).toHaveURL(/\/$/);
});
