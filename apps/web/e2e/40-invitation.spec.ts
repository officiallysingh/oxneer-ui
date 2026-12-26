/**
 * The way of someone invited to a private auction, on the real backend (T40-05, T40-13): they
 * accept on the auction's page without typing the code and complete the steps, or they decline;
 * and what the page says once an invitation is over. The auctioneer's side (inviting, sending
 * again, cancelling, revoking) is done through the API: those screens are the admin's.
 */
import {
  addStep,
  cancelInvitation,
  getAuction,
  getParticipant,
  nameOf,
  publishAuction,
  revokeParticipation,
  updateAuction,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import {
  actionPanel,
  auctionGone,
  auctionPagePath,
  cardOf,
  searchGridFor,
  stepDialog,
  stepRows,
  stepsLeft,
} from './40-support';
import { expect, test } from './support/fixtures';
import type { Seed } from './support/seed';
import {
  seedInvitation,
  seedInvitee,
  seedPrivateAuctionWithInvitation,
} from './support/seed/invitations';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

const acceptButton = (page: Page) =>
  actionPanel(page).getByRole('button', { name: 'Accept invitation' });
const answer = (page: Page) => page.locator('[data-slot="invitation-answer"]');
const declineDialog = (page: Page) => page.locator('[data-slot="decline-invitation-dialog"]');

/** The status of someone's invitation as the auctioneer reads it, with the comment it carries. */
async function invitationOf(auctioneer: ApiSession, auctionId: string, participantId: string) {
  const { invitation } = await getParticipant(auctioneer.api, auctionId, participantId);
  return { status: invitation ? nameOf(invitation.status) : null, comments: invitation?.comments };
}

test('someone invited finds the private auction, accepts without typing the code, and completes its steps', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);

  // A private auction is among the auctions of the person invited to it, and of nobody else.
  await page.goto('/');
  await searchGridFor(page, auction.title);
  await expect(cardOf(page, auction.title)).toContainText('Invited');
  await cardOf(page, auction.title).click();
  await expect(page).toHaveURL(new RegExp(`${auctionPagePath(auction.id)}$`));

  // They read by when to answer, and the steps that taking part asks for, with nothing to do yet.
  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'INVITED');
  await expect(panel).toContainText('You are invited to this auction');
  await expect(panel).toContainText('Accept by');
  await expect(page.locator('[data-slot="auction-steps"]')).toContainText(
    'Accept the invitation to start.',
  );
  // A step can be opened to read what it asks, not to do it.
  await expect(stepRows(page).first()).not.toHaveAttribute('data-state');
  await expect(stepRows(page).getByRole('button')).toHaveText(['View']);
  // The page has the code of their invitation: none is asked for.
  await expect(panel.getByLabel('Invitation code')).toHaveCount(0);

  await acceptButton(page).click();

  await expect(page.getByText('You accepted the invitation')).toBeVisible();
  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  await expect(panel).toContainText('You take part in this auction');
  await expect(answer(page)).toHaveCount(0);
  expect(
    await invitationOf(auctioneer.session, auction.id, invitation.participantId),
  ).toMatchObject({ status: 'ACCEPTED' });

  // The steps are theirs to do now: the terms, the one step of this auction.
  await panel.getByRole('button', { name: 'Complete the steps' }).click();
  await stepDialog(page).getByRole('button', { name: 'I accept' }).click();
  await stepDialog(page).getByRole('button', { name: 'Back to the auction' }).click();

  await expect(panel).toHaveAttribute('data-state', 'READY');
  await expect(stepsLeft(page)).toHaveText('You’re ready to bid.');
});

test('someone invited declines on the auction’s page, with a reason the auctioneer reads', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);
  await page.goto(auctionPagePath(auction.id));

  await actionPanel(page).getByRole('button', { name: 'Decline' }).click();
  const dialog = declineDialog(page);
  await expect(dialog.getByRole('heading', { name: 'Decline this invitation?' })).toBeVisible();

  // A reason is asked for, and one that is too short is not sent.
  await dialog.getByLabel('Why you decline').fill('No');
  await dialog.getByRole('button', { name: 'Decline invitation' }).click();
  await expect(dialog).toContainText('Write at least 5 characters.');
  expect(
    await invitationOf(auctioneer.session, auction.id, invitation.participantId),
  ).toMatchObject({ status: 'INVITED' });

  await dialog.getByLabel('Why you decline').fill('We sell no machines this year');
  await dialog.getByRole('button', { name: 'Decline invitation' }).click();

  // A private auction is not shown to someone who declined it: the page says why it went.
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'DECLINED');
  await expect(
    page.getByRole('heading', { name: 'You declined the invitation to this auction' }),
  ).toBeVisible();
  await expect(auctionGone(page)).toContainText(
    'To take part after all, ask the auctioneer to invite you again.',
  );
  await expect(dialog).toHaveCount(0);
  expect(await invitationOf(auctioneer.session, auction.id, invitation.participantId)).toEqual({
    status: 'DECLINED',
    comments: 'We sell no machines this year',
  });

  // And so it stays when the page is opened again.
  await page.reload();
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'DECLINED');
});

test('an invitation the auctioneer cancels while its page is open: accepting says so, and the page says why the auction went', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);
  await page.goto(auctionPagePath(auction.id));
  await expect(acceptButton(page)).toBeVisible();

  await cancelInvitation(auctioneer.session.api, auction.id, invitation.participantId);
  await acceptButton(page).click();

  await expect(
    page.getByText('This invitation was cancelled. Ask the auctioneer to invite you again.'),
  ).toBeVisible();
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'CANCELLED');
  await expect(
    page.getByRole('heading', { name: 'Your invitation to this auction was cancelled' }),
  ).toBeVisible();
  // Not what the page says of an auction that ended under the screen.
  await expect(page.getByRole('heading', { name: 'This auction has ended' })).toHaveCount(0);
  await expect(auctionGone(page).getByRole('link', { name: 'Sign in' })).toHaveCount(0);

  // Invited again, they are shown the auction again and accept.
  await seedInvitation(auctioneer.session, auction.id, invitee.username);
  await page.reload();
  await acceptButton(page).click();
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'STEPS_OPEN');
});

test('an invitation sent again while its page is open: the first accept is refused with the reason, the second accepts', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);
  await page.goto(auctionPagePath(auction.id));
  await expect(acceptButton(page)).toBeVisible();

  // The code the page read is replaced by a new one.
  await seedInvitation(auctioneer.session, auction.id, invitee.username);
  await acceptButton(page).click();

  await expect(page.locator('[data-slot="invitation-sent-again"]')).toHaveText(
    'The auctioneer sent this invitation again a moment ago. Press “Accept invitation” once more.',
  );
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'INVITED');

  await acceptButton(page).click();

  await expect(actionPanel(page)).toHaveAttribute('data-state', 'STEPS_OPEN');
});

test('where the page is given no code, the person types the one of the email: a wrong one is refused, the right one accepts', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);
  // Made here: this backend names the code in the person's own record from the invitation on.
  // The record is read from the real backend and passed on without the code, so the field the
  // page falls back to is shown; the accept itself goes to the real backend.
  await page.route(`**/api/v1/auctions/${auction.id}/participants/me`, async (route) => {
    const answerOfBackend = await route.fetch();
    const record = await answerOfBackend.json();
    record.invitation.code = null;
    await route.fulfill({ response: answerOfBackend, json: record });
  });
  await page.goto(auctionPagePath(auction.id));

  const panel = actionPanel(page);
  const code = panel.getByLabel('Invitation code');
  await expect(code).toBeVisible();
  await expect(panel).toContainText('The 6-digit code of your invitation email.');
  // Without what proves the invitation, declining is left to the link of the email.
  await expect(panel.getByRole('button', { name: 'Decline' })).toHaveCount(0);

  await code.fill('4829');
  await acceptButton(page).click();
  await expect(panel).toContainText('Type the 6 digits of the code.');

  await code.fill(invitation.code === '000000' ? '111111' : '000000');
  await acceptButton(page).click();
  // Said as what is wrong with the field, which has the keyboard again for the next code.
  await expect(panel.locator('#invitation-code-error')).toHaveText(
    'This code is not right. An invitation that was sent again has a new code: use the one of the latest email.',
  );
  await expect(code).toBeFocused();
  await expect(panel).toHaveAttribute('data-state', 'INVITED');

  // As it is copied from an email: with a space before it.
  await code.fill(` ${invitation.code}`);
  await expect(code).toHaveValue(invitation.code);
  await acceptButton(page).click();

  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
});

/**
 * A private auction whose invitations stand for a few seconds only: its one step is mandatory
 * and due that long from now, and an invitation stands until the first such step is due.
 */
async function privateAuctionWhoseInvitationsExpireIn(seed: Seed, seconds: number) {
  const auctioneer = await seed.auctioneer();
  const { api } = auctioneer.session;
  const auction = await seed.auction('SCHEDULED');
  const read = await getAuction(api, auction.id, []);
  const startsAt = Date.parse(read.data.schedule!.startTime!);
  const dueBeforeTheStart = Math.floor((startsAt - Date.now()) / 1000) - seconds;
  await addStep(api, auction.id, {
    phase: 'PRE_AUCTION',
    type: 'BANK_DETAIL_FORM_STEP',
    name: 'Refund account',
    description: 'Where a deposit goes back to.',
    mandatory: true,
    deadline: `PT${dueBeforeTheStart}S`,
  });
  const { etag } = await getAuction(api, auction.id, []);
  await updateAuction(api, auction.id, { accessibility: 'PRIVATE' }, etag);
  await publishAuction(api, auction.id);
  return { auction, auctioneer };
}

test('an invitation that is not answered in time: accepting says that it has expired, and so does the page from then on', async ({
  page,
  seed,
  browseAs,
}) => {
  test.setTimeout(90_000);
  const STANDS_FOR_SECONDS = 20;
  // Before the seconds count: the person, and the auction page opened once (the development
  // server builds a page at its first opening), so that only the invitation and one opening
  // of the page stand between the auction's making and the look at the standing invitation.
  const invitee = await seedInvitee('Ella');
  await browseAs(invitee.session);
  await page.goto(auctionPagePath('000000000000000000000000'));
  await expect(auctionGone(page)).toBeVisible();

  const { auction, auctioneer } = await privateAuctionWhoseInvitationsExpireIn(
    seed,
    STANDS_FOR_SECONDS,
  );
  await seedInvitation(auctioneer.session, auction.id, invitee.username);
  const expiresAt = Date.now() + STANDS_FOR_SECONDS * 1000;
  await page.goto(auctionPagePath(auction.id));
  await expect(actionPanel(page)).toContainText('Accept by');

  await page.waitForTimeout(Math.max(0, expiresAt - Date.now()) + 2_000);
  await acceptButton(page).click();

  await expect(
    page.getByText(
      'This invitation has expired, and invitations to this auction are no longer sent.',
    ),
  ).toBeVisible();
  // The backend still calls the invitation "invited" until its housekeeping: its time says it.
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'EXPIRED');
  await expect(
    page.getByRole('heading', { name: 'Your invitation to this auction has expired' }),
  ).toBeVisible();
  await expect(auctionGone(page)).toContainText('Invitations to this auction are no longer sent.');

  await page.reload();
  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'EXPIRED');
});

test('someone whose participation in a private auction was revoked reads so, with the auctioneer’s reason', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(invitee.session);
  await page.goto(auctionPagePath(auction.id));
  await acceptButton(page).click();
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'STEPS_OPEN');

  await revokeParticipation(
    auctioneer.session.api,
    auction.id,
    invitation.participantId,
    'The company registration could not be verified',
  );
  await page.reload();

  await expect(auctionGone(page)).toHaveAttribute('data-ending', 'REVOKED');
  await expect(
    page.getByRole('heading', { name: 'Your participation in this auction was revoked' }),
  ).toBeVisible();
  await expect(auctionGone(page)).toContainText('The company registration could not be verified');
  await expect(auctionGone(page)).not.toContainText('invite you again');
});

test('the address of someone else’s accept link shows nothing of the auction, and says that the invitation is another’s', async ({
  page,
  seed,
  browseAs,
}) => {
  const { auction, invitation } = await seedPrivateAuctionWithInvitation(seed);
  const stranger = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName: 'Sana',
    lastName: 'Stranger',
  });
  await browseAs(stranger.session);

  await page.goto(`${auctionPagePath(auction.id)}?invitation=${invitation.code}`);

  await expect(
    page.getByRole('heading', { name: 'This invitation is not for this account' }),
  ).toBeVisible();
  await expect(auctionGone(page)).toContainText('It was sent to another email address');
  await expect(page.getByText(auction.title)).toHaveCount(0);
  await expect(acceptButton(page)).toHaveCount(0);

  // The page offers what it tells them to do: this account is signed out, and the sign-in
  // comes back here with the code of the link.
  await page.getByRole('button', { name: 'Sign in with another account' }).click();
  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/);
  expect(new URL(page.url()).searchParams.get('callbackUrl')).toBe(
    `${auctionPagePath(auction.id)}?invitation=${invitation.code}`,
  );
});
