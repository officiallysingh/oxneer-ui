/**
 * What a row of the participants does, on the real backend: an invitation cancelled and sent
 * again, a participation revoked with its reason, a participant removed, what each refuses and
 * to whom each is offered, and the same on a phone.
 */
import { getParticipant, listParticipants, nameOf, type Participant } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { auctionToTakePeopleOutOf } from './30-people';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import type { SeededUser } from './support/seed';
import {
  seedInvitation,
  seedInvitee,
  seedPrivateAuctionWithInvitation,
} from './support/seed/invitations';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

function peopleOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=people`;
}

/** A person in the list: a row on a desk, a card on a phone. */
function personShown(page: Page, user: SeededUser): Locator {
  return page.locator('tr, article').filter({ hasText: user.username }).filter({ visible: true });
}

function invitationOf(page: Page, user: SeededUser): Locator {
  return personShown(page, user).locator('[data-slot="invitation-status"]');
}

function menuButtonOf(page: Page, user: SeededUser): Locator {
  return personShown(page, user).getByRole('button', { name: /^Actions for / });
}

async function openMenuOf(page: Page, user: SeededUser): Promise<Locator> {
  await menuButtonOf(page, user).click();
  return page.getByRole('menu');
}

async function choose(page: Page, user: SeededUser, action: string): Promise<void> {
  const menu = await openMenuOf(page, user);
  await menu.getByRole('menuitem', { name: action }).click();
}

function itemsOf(menu: Locator): Promise<string[]> {
  return menu.getByRole('menuitem').allInnerTexts();
}

/** The participant as the backend holds them, found by username. */
async function participantOf(
  session: ApiSession,
  auctionId: string,
  user: SeededUser,
): Promise<Participant | undefined> {
  const found = await listParticipants(session.api, auctionId, { phrases: [user.username] });
  return found.content.find((participant) => participant.username === user.username);
}

function statusOf(participant: Participant | undefined): string | null {
  return participant?.invitation ? nameOf(participant.invitation.status) : null;
}

/** What the invitee is answered when they accept with this code. */
async function acceptAs(invitee: SeededUser, auctionId: string, code: string) {
  const { error, response } = await invitee.session.api
    .POST('/api/v1/auctions/{id}/invitations/accept', {
      params: { path: { id: auctionId } },
      body: { code },
    })
    .then(
      (answer) => ({ error: null, response: answer.response }),
      (problem: { status: number; code: string }) => ({ error: problem, response: null }),
    );
  return { status: error?.status ?? response?.status, code: error?.code };
}

async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test('an invitation is cancelled after a confirmation: the code stops working, and the person is invited again', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));
  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'INVITED');

  // Someone invited takes no part: there is nothing to revoke.
  const menu = await openMenuOf(page, invitee);
  expect(await itemsOf(menu)).toEqual([
    'Send invitation again',
    'Cancel invitation…',
    'Remove from auction…',
  ]);
  await menu.getByRole('menuitem', { name: 'Cancel invitation…' }).click();

  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Cancel the invitation to Indu Invitee?');
  await expect(dialog).toContainText('The code in their email will stop working');
  await dialog.getByRole('button', { name: 'Cancel invitation' }).click();

  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'CANCELLED');
  await expect(page.getByText('The invitation to Indu Invitee is cancelled.')).toBeVisible();
  const cancelled = await getParticipant(
    auctioneer.session.api,
    auction.id,
    invitation.participantId,
  );
  expect(statusOf(cancelled)).toBe('CANCELLED');
  expect(cancelled.invitation?.code).toBeNull();
  expect(await acceptAs(invitee, auction.id, invitation.code)).toEqual({
    status: 409,
    code: 'invitation-already-cancelled',
  });

  // A cancelled invitation is sent again at once, with a new code.
  const inbox = inboxOf(invitee.emailId);
  const menuAfter = await openMenuOf(page, invitee);
  expect(await itemsOf(menuAfter)).toEqual(['Invite again', 'Remove from auction…']);
  await menuAfter.getByRole('menuitem', { name: 'Invite again' }).click();

  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'INVITED');
  await expect(invitationOf(page, invitee)).toContainText('sent 2 times');
  const again = await getParticipant(auctioneer.session.api, auction.id, invitation.participantId);
  expect(statusOf(again)).toBe('INVITED');
  expect(again.invitation?.count).toBe(2);
  expect(again.invitation?.code).not.toBe(invitation.code);
  const mail = await inbox.next();
  expect(mail.text).toContain(again.invitation?.code ?? 'no code');
});

test('an invitation the person accepted under the open confirmation is not cancelled: the list says so and shows them taking part', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));
  await choose(page, invitee, 'Cancel invitation…');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();

  expect((await acceptAs(invitee, auction.id, invitation.code)).status).toBe(200);
  await dialog.getByRole('button', { name: 'Cancel invitation' }).click();

  await expect(
    page.getByText('Indu Invitee accepted the invitation meanwhile and takes part.'),
  ).toBeVisible();
  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'ACCEPTED');
  expect(statusOf(await participantOf(auctioneer.session, auction.id, invitee))).toBe('ACCEPTED');
  // Who takes part is revoked or removed, and has no invitation to cancel or send.
  expect(await itemsOf(await openMenuOf(page, invitee))).toEqual([
    'Revoke participation…',
    'Remove from auction…',
  ]);
});

test('a declined invitation sent again within five minutes asks first, and "Send anyway" sends it', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, invitee, invitation } = await seedPrivateAuctionWithInvitation(seed);
  await invitee.session.api.POST('/api/v1/auctions/{id}/invitations/decline', {
    params: { path: { id: auction.id } },
    body: { code: invitation.code, emailId: invitee.emailId, comments: 'Not this time, thank you' },
  });
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));
  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'DECLINED');
  // What the invitee wrote when declining stands with the status.
  await expect(invitationOf(page, invitee)).toContainText('Not this time, thank you');

  await choose(page, invitee, 'Invite again');

  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Send it to Indu Invitee anyway?');
  await expect(dialog).toContainText('It can be sent again after');
  await dialog.getByRole('button', { name: 'Send anyway' }).click();

  await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'INVITED');
  const again = await getParticipant(auctioneer.session.api, auction.id, invitation.participantId);
  expect(statusOf(again)).toBe('INVITED');
  expect(again.invitation?.count).toBe(2);
  // The comment of the decline is gone with it.
  expect(again.invitation?.comments ?? null).toBeNull();
});

test('a participation is revoked with a reason the person is emailed; it is final, and who paid stays on the record', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, paid, worked } = await auctionToTakePeopleOutOf(seed);
  const reason = 'The company registration could not be verified';
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));

  // Who reported a payment can be revoked but not removed, and the menu says why.
  const menuOfPaid = await openMenuOf(page, paid);
  const remove = menuOfPaid.getByRole('menuitem', { name: 'Remove from auction…' });
  await expect(remove).toHaveAttribute('aria-disabled', 'true');
  await remove.hover();
  await expect(page.getByRole('tooltip')).toContainText(
    'They paid or reported a payment, which stays on the auction’s record. Revoke their participation instead.',
  );
  // The first Escape closes the reason, the second the menu.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await choose(page, worked, 'Revoke participation…');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Revoke the participation of Wasim Person?');
  await expect(dialog).toContainText('This can’t be undone.');
  await expect(dialog.locator('[data-slot="revoke-money-note"]')).toHaveCount(0);
  const confirm = dialog.getByRole('button', { name: 'Revoke participation' });
  const reasonField = dialog.getByRole('textbox', { name: 'Reason' });

  // Both are needed: the person's username typed, and a reason of five characters or more.
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').last().fill(worked.username);
  await expect(confirm).toBeDisabled();
  await reasonField.fill('No');
  await reasonField.blur();
  await expect(dialog.getByRole('alert')).toContainText('A reason has 5 to 255 characters.');
  await expect(confirm).toBeDisabled();
  await reasonField.fill(`  ${reason}  `);
  const inbox = inboxOf(worked.emailId);
  await confirm.click();

  await expect(dialog).toHaveCount(0);
  await expect(invitationOf(page, worked)).toHaveAttribute('data-status', 'REVOKED');
  await expect(invitationOf(page, worked)).toContainText(reason);
  const revoked = await participantOf(auctioneer.session, auction.id, worked);
  expect(statusOf(revoked)).toBe('REVOKED');
  // Sent without the space typed around it.
  expect(revoked?.invitation?.comments).toBe(reason);
  const mail = await inbox.next('revoked');
  expect(mail.text).toContain(reason);

  // It is final: nothing but removing is left, and the person can't join again.
  expect(await itemsOf(await openMenuOf(page, worked))).toEqual(['Remove from auction…']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  const joinedAgain = await worked.session.api
    .POST('/api/v1/auctions/{id}/participants/me', { params: { path: { id: auction.id } } })
    .then(
      () => 'joined',
      (problem: { code: string }) => problem.code,
    );
  expect(joinedAgain).toBe('participation-revoked');

  // Revoking someone who paid says what becomes of the money.
  await choose(page, paid, 'Revoke participation…');
  await expect(dialog.locator('[data-slot="revoke-money-note"]')).toContainText('Refund due');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(statusOf(await participantOf(auctioneer.session, auction.id, paid))).toBe('NA');
});

test('a participant is removed after a confirmation that says what goes with them, and can join again', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, worked, joined } = await auctionToTakePeopleOutOf(seed);
  await browseAs(auctioneer.session);
  await page.goto(peopleOf(auction.id));
  await expect(personShown(page, worked)).toBeVisible();

  await choose(page, worked, 'Remove from auction…');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Remove Wasim Person from this auction?');
  await expect(dialog).toContainText('the answers they gave and the files they uploaded');
  // Closing the question removes nobody.
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(await participantOf(auctioneer.session, auction.id, worked)).toBeDefined();

  await choose(page, worked, 'Remove from auction…');
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();

  await expect(page.getByText('Wasim Person is removed from this auction.')).toBeVisible();
  await expect(personShown(page, worked)).toHaveCount(0);
  await expect(personShown(page, joined)).toBeVisible();
  expect(await participantOf(auctioneer.session, auction.id, worked)).toBeUndefined();

  // The record is gone, so the person starts over.
  await worked.session.api.POST('/api/v1/auctions/{id}/participants/me', {
    params: { path: { id: auction.id } },
  });
  expect(statusOf(await participantOf(auctioneer.session, auction.id, worked))).toBe('NA');
});

test('each action is offered only with its own permission, and a reader has none', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const { auction, auctioneer, worked } = await auctionToTakePeopleOutOf(seed);
  const announced = await seedInvitee('Anil');
  await auctioneer.session.api.POST('/api/v1/auctions/{id}/invitations', {
    params: { path: { id: auction.id } },
    body: { loginName: announced.username, forceReInvite: false },
  });
  const staffWith = async (name: string, permissions: string[]) => {
    const role = await seedRole(seededAdministrator, {
      namePrefix: `test_people_${name}`,
      label: `People ${name} of a test`,
      permissions: [P.auctions.read, P.participants.read, ...permissions],
    });
    return seedStaffUser(seededAdministrator, {
      namePrefix: `e2e_people${name}`,
      firstName: 'Staff',
      lastName: 'Member',
      role,
    });
  };
  const [reader, inviter, revoker, remover] = await Promise.all([
    staffWith('reader', []),
    staffWith('inviter', [P.participants.invite]),
    staffWith('revoker', [P.participants.revoke]),
    staffWith('remover', [P.participants.delete]),
  ]);

  await browseAs(reader.session);
  await page.goto(peopleOf(auction.id));
  await expect(personShown(page, worked)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Actions for / })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Actions' })).toHaveCount(0);

  // Who may invite sends a public auction's notice again, and takes nobody out.
  await browseAs(inviter.session);
  await page.goto(peopleOf(auction.id));
  await expect(personShown(page, worked)).toBeVisible();
  await expect(menuButtonOf(page, worked)).toHaveCount(0);
  expect(await itemsOf(await openMenuOf(page, announced))).toEqual(['Send notice again']);
  await page.keyboard.press('Escape');

  await browseAs(revoker.session);
  await page.goto(peopleOf(auction.id));
  await expect(personShown(page, worked)).toBeVisible();
  await expect(menuButtonOf(page, announced)).toHaveCount(0);
  expect(await itemsOf(await openMenuOf(page, worked))).toEqual(['Revoke participation…']);
  await page.keyboard.press('Escape');

  // Who may only remove is offered that, for someone whose record can go, and no revoke.
  await browseAs(remover.session);
  await page.goto(peopleOf(auction.id));
  await expect(personShown(page, worked)).toBeVisible();
  const offeredToTheRemover = [...(await itemsOf(await openMenuOf(page, worked)))];
  expect(offeredToTheRemover).toContain('Remove from auction…');
  expect(offeredToTheRemover).not.toContain('Revoke participation…');
});

test('once the auction runs nobody is taken out of it: no row has an action', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('LIVE');
  await browseAs(auctioneer.session);

  await page.goto(peopleOf(auction.id));

  await expect(
    page.locator('[data-slot="invitation-status"]').filter({ visible: true }),
  ).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Actions for / })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a card has the same actions, and the questions fit the screen', async ({
    page,
    browseAs,
    seed,
  }) => {
    const { auction, auctioneer, invitee, invitation } =
      await seedPrivateAuctionWithInvitation(seed);
    const second = await seedInvitee('Dina');
    await seedInvitation(auctioneer.session, auction.id, second.username);
    await browseAs(auctioneer.session);
    await page.goto(peopleOf(auction.id));
    await expect(personShown(page, invitee)).toBeVisible();
    expect(await overflowOf(page), 'the list is wider than the screen by').toBe(0);

    const trigger = menuButtonOf(page, invitee);
    const box = await trigger.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    await choose(page, invitee, 'Cancel invitation…');
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    expect(await overflowOf(page), 'the question is wider than the screen by').toBe(0);
    await dialog.getByRole('button', { name: 'Cancel invitation' }).click();

    await expect(invitationOf(page, invitee)).toHaveAttribute('data-status', 'CANCELLED');
    const cancelled = await getParticipant(
      auctioneer.session.api,
      auction.id,
      invitation.participantId,
    );
    expect(statusOf(cancelled)).toBe('CANCELLED');
    // The other invitation is untouched.
    await expect(invitationOf(page, second)).toHaveAttribute('data-status', 'INVITED');
  });
});
