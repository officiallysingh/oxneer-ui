/**
 * Inviting people to an auction on the real backend: a user found by the search, a person
 * without an account by their email, the same invitation sent again within five minutes, a
 * public auction's notice, invitations that close while the form is open, a viewer who may not
 * invite, and the form on a phone.
 */
import {
  changeStep,
  getAuction,
  getParticipant,
  listAuctionSteps,
  listParticipants,
  nameOf,
  publishAuction,
  updateAuction,
  type Participant,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { joinAuction } from './30-people';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import type { Seed, SeededAuction, SeededUser } from './support/seed';
import { seedInvitee, seedPrivateAuction } from './support/seed/invitations';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

function peopleOf(auctionId: string, query = ''): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=people${query}`;
}

function inviteForm(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Invite people' });
}

function whomField(page: Page): Locator {
  return inviteForm(page).getByRole('combobox', { name: 'Whom to invite' });
}

function sendButton(page: Page): Locator {
  return inviteForm(page).getByRole('button', { name: 'Send invitation' });
}

function refusal(page: Page): Locator {
  return inviteForm(page).locator('[data-slot="invite-refusal"]');
}

/** "Invite people" as the screen offers it: above the list on a desk, under it on a phone. */
function inviteButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Invite people' }).filter({ visible: true });
}

/** The line that says until when invitations go out, in the list (not the form's own). */
function windowNoteOfList(page: Page): Locator {
  return page.locator('[data-slot="people-tab"] [data-slot="invite-window"]');
}

/** A person in the list: a row on a desk, a card on a phone. */
function personShown(page: Page, text: string): Locator {
  return page.locator('tr, article').filter({ hasText: text }).filter({ visible: true });
}

/** Searches the users for what is typed and picks the one with this username. */
async function pickUser(page: Page, user: SeededUser) {
  await whomField(page).fill(user.username);
  await page.getByRole('option').filter({ hasText: user.username }).click();
  await expect(inviteForm(page).locator('[data-slot="picked-invitee"]')).toContainText(
    user.username,
  );
}

/** The participants of the auction as the backend holds them. */
async function participantsOf(session: ApiSession, auctionId: string): Promise<Participant[]> {
  const page = await listParticipants(session.api, auctionId, {});
  return page.content ?? [];
}

/** The one participant the auction has: a test that invited one person reads them back. */
async function onlyParticipantOf(session: ApiSession, auctionId: string): Promise<Participant> {
  const people = await participantsOf(session, auctionId);
  const [participant] = people;
  if (people.length !== 1 || !participant) {
    throw new Error(`The auction ${auctionId} has ${people.length} participants, not one.`);
  }
  return participant;
}

/** An email nobody has an account with. */
function emailOfNobody(): string {
  return `e2e.newcomer.${Date.now().toString(36)}@example.com`;
}

test('an auctioneer finds a user and invites them; the invitation is mailed with its code', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction, invitee] = await Promise.all([
    seed.auctioneer(),
    seedPrivateAuction(seed),
    seedInvitee('Ila'),
  ]);
  await browseAs(auctioneer.session);

  await page.goto(peopleOf(auction.id));

  await expect(page.getByText('No participants yet').filter({ visible: true })).toBeVisible();
  await expect(windowNoteOfList(page)).toContainText('Invite until');

  await inviteButton(page).click();
  await expect(inviteForm(page)).toContainText('6-digit code');
  await expect(inviteForm(page)).toContainText('Invite until');
  await expect(sendButton(page)).toBeDisabled();

  await pickUser(page, invitee);
  const inbox = inboxOf(invitee.emailId);
  await sendButton(page).click();

  await expect(page.getByText('Invitation sent to Ila Invitee')).toBeVisible();
  await expect(inviteForm(page).getByRole('list', { name: 'Invited just now' })).toContainText(
    'Ila Invitee',
  );
  // The form is empty again, for the next person.
  await expect(whomField(page)).toHaveValue('');

  // The backend holds the invitation, and mailed the code it holds.
  const participant = await onlyParticipantOf(auctioneer.session, auction.id);
  expect(participant.username).toBe(invitee.username);
  expect(participant.invitation?.status).toEqual({ INVITED: 'Invited' });
  const held = await getParticipant(auctioneer.session.api, auction.id, participant.id ?? '');
  const mail = await inbox.next();
  expect(mail.text).toContain(held.invitation?.code ?? 'no code');

  await inviteForm(page).getByRole('button', { name: 'Done' }).click();
  await expect(inviteForm(page)).toBeHidden();
  const row = personShown(page, `@${invitee.username}`);
  await expect(row.locator('[data-slot="invitation-status"]')).toHaveAttribute(
    'data-status',
    'INVITED',
  );
  await expect(row).toContainText('accept by');
});

test('an invitation sent a moment ago is sent again only when the auctioneer says "Send anyway"', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction, invitee] = await Promise.all([
    seed.auctioneer(),
    seedPrivateAuction(seed),
    seedInvitee('Juhi'),
  ]);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));
  await inviteButton(page).click();
  await pickUser(page, invitee);
  await sendButton(page).click();
  await expect(page.getByText('Invitation sent to Juhi Invitee')).toBeVisible();

  await pickUser(page, invitee);
  await sendButton(page).click();

  // Not a failure: the backend says when it can be sent again, and the form offers to send it now.
  await expect(refusal(page)).toHaveAttribute('data-kind', 'send-anyway');
  await expect(refusal(page)).toContainText(
    `An invitation was sent to ${invitee.username} recently`,
  );
  const once = await onlyParticipantOf(auctioneer.session, auction.id);
  expect(once.invitation?.count).toBe(1);

  const inbox = inboxOf(invitee.emailId);
  await refusal(page).getByRole('button', { name: 'Send anyway' }).click();

  await expect(refusal(page)).toBeHidden();
  await inbox.next();
  const twice = await onlyParticipantOf(auctioneer.session, auction.id);
  expect(twice.invitation?.count).toBe(2);

  await inviteForm(page).getByRole('button', { name: 'Done' }).click();
  await expect(personShown(page, `@${invitee.username}`)).toContainText('sent 2 times');
});

test('a person without an account is invited by email, from an address that opens the form at once', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seedPrivateAuction(seed)]);
  const email = emailOfNobody();
  await browseAs(auctioneer.session);

  // Where the wizard leads after publishing an auction by invitation.
  await page.goto(peopleOf(auction.id, '&invite=1'));

  await expect(inviteForm(page)).toBeVisible();
  // A mobile number is asked only of someone the form invites by email.
  await expect(inviteForm(page).getByLabel('Mobile number')).toHaveCount(0);

  await whomField(page).fill(email);
  await expect(page.getByRole('listbox', { name: 'Users who match' })).toContainText(
    'You can invite this address all the same',
  );
  await whomField(page).press('Escape');
  await expect(inviteForm(page)).toContainText(`${email} is invited as it is written`);

  const mobile = inviteForm(page).getByLabel('Mobile number');
  await mobile.fill('12345');
  await expect(inviteForm(page)).toContainText('Enter a valid 10-digit Indian mobile number.');
  await expect(sendButton(page)).toBeDisabled();
  await mobile.fill('9876500001');

  const inbox = inboxOf(email);
  await sendButton(page).click();

  await expect(page.getByText(`Invitation sent to ${email}`)).toBeVisible();
  const participant = await onlyParticipantOf(auctioneer.session, auction.id);
  expect(participant.existingUser).toBe(false);
  expect(participant.emailId).toBe(email);
  expect(participant.mobileNo).toBe('9876500001');
  await inbox.next();

  await inviteForm(page).getByRole('button', { name: 'Done' }).click();
  // Closed, the address no longer asks for the form: a reload shows the list.
  await expect(page).not.toHaveURL(/invite=/);
  await expect(page).toHaveURL(/tab=people/);
  const row = personShown(page, email);
  await expect(row).toContainText('Not registered');
  await expect(row.locator('[data-slot="invitation-status"]')).toHaveAttribute(
    'data-status',
    'INVITED',
  );
});

test('a public auction sends a notice, and says so of someone who joined on their own', async ({
  page,
  browseAs,
  seed,
}) => {
  const [auctioneer, auction, [joined], invitee] = await Promise.all([
    seed.auctioneer(),
    seed.auction('PUBLISHED'),
    seed.participants(),
    seedInvitee('Kavya'),
  ]);
  await joinAuction(joined.session, auction.id);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));

  await inviteButton(page).click();
  await expect(inviteForm(page)).toContainText('emailed a notice of this auction');
  await pickUser(page, invitee);
  await sendButton(page).click();
  await expect(page.getByText('Invitation sent to Kavya Invitee')).toBeVisible();

  // Someone who takes part already is not sent anything, and the form says why in its own words.
  await pickUser(page, joined);
  await sendButton(page).click();
  await expect(refusal(page)).toContainText(
    'joined this auction on their own and takes part: there is nothing to send.',
  );

  await inviteForm(page).getByRole('button', { name: 'Done' }).click();
  const row = personShown(page, `@${invitee.username}`);
  await expect(row.locator('[data-slot="invitation-status"]')).toHaveAttribute(
    'data-status',
    'ANNOUNCED',
  );
  // A notice is not accepted, so it has no time to accept it by.
  await expect(row).not.toContainText('accept by');
});

/**
 * A new private auction whose terms, its one mandatory step, are due in so many seconds: that is
 * when its invitations close.
 */
async function privateAuctionClosingInvitationsIn(
  seed: Seed,
  seconds: number,
): Promise<SeededAuction> {
  const [auctioneer, auction] = await Promise.all([seed.auctioneer(), seed.auction('SCHEDULED')]);
  const { api } = auctioneer.session;
  const [{ data: setUp, etag }, steps] = await Promise.all([
    getAuction(api, auction.id, []),
    listAuctionSteps(api, auction.id),
  ]);
  const terms = steps.find((step) => nameOf(step.type) === 'TNC_FORM_STEP');
  if (!terms?.id || !('tncText' in terms) || !etag) {
    throw new Error(`The auction ${auction.id} has no terms step to give a deadline.`);
  }
  const startsAt = Date.parse(setUp.schedule?.startTime ?? '');
  const dueBeforeStartSeconds = Math.round((startsAt - Date.now()) / 1000) - seconds;

  const changed = await changeStep(
    api,
    auction.id,
    terms.id,
    {
      type: 'TNC_FORM_STEP',
      name: terms.name,
      mandatory: true,
      deadline: `PT${dueBeforeStartSeconds}S`,
      tncText: terms.tncText ?? undefined,
    },
    etag,
  );
  if (!changed.etag) throw new Error(`Changing the terms of ${auction.id} answered no version.`);
  await updateAuction(api, auction.id, { accessibility: 'PRIVATE' }, changed.etag);
  // The step's deadline says until when people can enter: publishing takes no answer to that.
  await publishAuction(api, auction.id);
  return { ...auction, status: 'PUBLISHED' };
}

test('invitations close when the first mandatory step is due: the screen says so and the backend refuses politely', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const [auctioneer, invitee] = await Promise.all([seed.auctioneer(), seedInvitee('Lata')]);
  const auction = await privateAuctionClosingInvitationsIn(seed, 25);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));

  await expect(windowNoteOfList(page)).toContainText('Invite until');
  await inviteButton(page).click();
  await pickUser(page, invitee);

  // The step falls due while the form is open: the form says so, and leaves the verdict to the backend.
  const noteOfForm = inviteForm(page).locator('[data-slot="invite-window"]');
  await expect(noteOfForm).toHaveAttribute('data-state', 'closed', { timeout: 40_000 });
  await expect(noteOfForm).toContainText('when the first mandatory step was due');

  await sendButton(page).click();

  await expect(refusal(page)).toHaveAttribute('data-kind', 'closed');
  await expect(refusal(page)).toContainText('Invitations are sent only until');
  await expect(sendButton(page)).toBeDisabled();
  expect(await participantsOf(auctioneer.session, auction.id)).toHaveLength(0);

  await inviteForm(page).getByRole('button', { name: 'Cancel' }).click();
  // Nobody can be invited any more: the offer is gone, and the list says since when.
  await expect(inviteButton(page)).toHaveCount(0);
  await expect(windowNoteOfList(page)).toContainText('Invitations were sent until');
});

test('a viewer who may not invite is offered nothing of it, not even by the address', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_invite_reader',
    label: 'Participants reader of a test',
    permissions: [P.auctions.read, P.participants.read, P.auctionWorkflow.read],
  });
  const [reader, auction] = await Promise.all([
    seedStaffUser(seededAdministrator, {
      namePrefix: 'e2e_invitereader',
      firstName: 'Rhea',
      lastName: 'Reader',
      role,
    }),
    seedPrivateAuction(seed),
  ]);
  await browseAs(reader.session);

  await page.goto(peopleOf(auction.id, '&invite=1'));

  await expect(page.getByText('No participants yet').filter({ visible: true })).toBeVisible();
  await expect(inviteButton(page)).toHaveCount(0);
  await expect(inviteForm(page)).toHaveCount(0);
  await expect(windowNoteOfList(page)).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('people are invited from the footer of the list, in a form that fits the screen', async ({
    page,
    browseAs,
    seed,
  }) => {
    const [auctioneer, auction, invitee] = await Promise.all([
      seed.auctioneer(),
      seedPrivateAuction(seed),
      seedInvitee('Mira'),
    ]);
    await browseAs(auctioneer.session);
    await page.goto(peopleOf(auction.id));

    await inviteButton(page).click();
    await pickUser(page, invitee);
    // A username in one line must not push the form's right edge off the screen.
    const widerBy = await inviteForm(page).evaluate((form) => form.scrollWidth - form.clientWidth);
    expect(widerBy).toBe(0);
    await expect(
      inviteForm(page).getByRole('button', { name: 'Choose someone else' }),
    ).toBeInViewport({ ratio: 1 });
    await sendButton(page).click();
    await expect(page.getByText('Invitation sent to Mira Invitee')).toBeVisible();

    await inviteForm(page).getByRole('button', { name: 'Done' }).click();
    await expect(personShown(page, `@${invitee.username}`)).toContainText('Invited');
  });
});
