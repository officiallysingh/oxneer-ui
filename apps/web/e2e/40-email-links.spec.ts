/**
 * Where the links of the backend's emails land (Q.1, Q.4, C.6). Each journey follows a link out
 * of a mail the real backend sent, read from the mail sink, at this run's own address.
 */
import type { Page } from '@playwright/test';

import { getParticipant, nameOf } from '@oxneer/api';

import { fillSignIn } from './10-support';
import {
  acceptTerms,
  actionPanel,
  auctionGone,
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
import { seedInvitation, seedInvitee, seedPrivateAuction } from './support/seed/invitations';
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
  // The view opens on the participant the mail is about, with the step that waited.
  const participant = page.getByRole('dialog', { name: 'Lina Linked' });
  await expect(participant.getByRole('article', { name: STEP_NAMES.profile })).toBeVisible();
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

/**
 * A private auction and the mail that invites a new person to it: the mail carries the code, a
 * link that accepts and a link that declines.
 */
async function mailOfAnInvitation(seed: Seed) {
  const [auctioneer, auction, invitee] = await Promise.all([
    seed.auctioneer(),
    seedPrivateAuction(seed),
    seedInvitee('Mira'),
  ]);
  const toInvitee = inboxOf(invitee.emailId);
  const invitation = await seedInvitation(auctioneer.session, auction.id, invitee.username);
  const mail = await toInvitee.next('invited to an auction');
  return { auction, auctioneer, invitee, invitation, mail };
}

/** One of the two links of an invitation mail, by what its path ends with once it is read. */
function invitationLinkOf(mail: Mail, action: 'accept' | 'decline'): string {
  const link = mail.links.find((address) => {
    const written = decodeURIComponent(new URL(address).pathname.slice(1));
    return Buffer.from(written, 'base64').toString('utf8').endsWith(`/${action}`);
  });
  if (!link) throw new Error(`The mail "${mail.subject}" carries no link to ${action}.`);
  return onThisApp(link);
}

test('the accept link of an invitation: the person signs in, and accepts on the auction’s page without typing the code', async ({
  page,
  seed,
}) => {
  const { auction, auctioneer, invitee, invitation, mail } = await mailOfAnInvitation(seed);
  // Made here: this backend also names the code in the person's own record, which the page
  // would take first. The record is read from the real backend and passed on without the code,
  // so the accept below proves that the code of the link is the one that is sent.
  await page.route(`**/api/v1/auctions/${auction.id}/participants/me`, async (route) => {
    const answerOfBackend = await route.fetch();
    const record = await answerOfBackend.json();
    if (record?.invitation) record.invitation.code = null;
    await route.fulfill({ response: answerOfBackend, json: record });
  });

  await page.goto(invitationLinkOf(mail, 'accept'));

  // A private auction is shown to nobody who is not signed in: the sign-in comes first, and
  // takes the code of the link along.
  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/);
  expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(
    `${auctionPagePath(auction.id)}?invitation=${invitation.code}`,
  );
  await fillSignIn(page, invitee.username, invitee.password);

  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'INVITED');
  await expect(panel.getByLabel('Invitation code')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Accept invitation' }).click();

  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  const record = await getParticipant(auctioneer.session.api, auction.id, invitation.participantId);
  expect(nameOf(record.invitation!.status)).toBe('ACCEPTED');
});

test('the decline link of an invitation needs no sign-in: a reason, and the invitation is declined', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee, invitation, mail } = await mailOfAnInvitation(seed);

  await page.goto(invitationLinkOf(mail, 'decline'));

  const decline = page.locator('[data-slot="email-link-decline"]');
  await expect(decline.getByRole('heading', { name: 'Decline this invitation?' })).toBeVisible();
  await expect(decline).toContainText(
    `This invitation to an auction on Oxneer was sent to ${invitee.emailId}.`,
  );
  await expect(page).not.toHaveURL(/sign-in/);

  await decline.getByLabel('Why you decline').fill('Not our line of goods');
  await decline.getByRole('button', { name: 'Decline invitation' }).click();

  const declined = page.locator('[data-slot="email-link-declined"]');
  // The form is gone with the button that had the keyboard: the page's heading has it now.
  await expect(
    declined.getByRole('heading', { level: 1, name: 'You declined the invitation' }),
  ).toBeFocused();
  await expect(declined).toContainText('The auctioneer has been told.');
  const record = await getParticipant(auctioneer.session.api, auction.id, invitation.participantId);
  expect(nameOf(record.invitation!.status)).toBe('DECLINED');
  expect(record.invitation!.comments).toBe('Not our line of goods');

  // The link a second time says that it is done, and asks for no reason again.
  await page.reload();
  await page.getByLabel('Why you decline').fill('Not our line of goods');
  await page.getByRole('button', { name: 'Decline invitation' }).click();
  await expect(
    page.getByRole('heading', { name: 'This invitation was declined already' }),
  ).toBeVisible();

  // Signed in, the person reads on the auction's address what became of the invitation.
  await browseAs(invitee.session);
  await page.goto(auctionPagePath(auction.id));
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'DECLINED');
});
