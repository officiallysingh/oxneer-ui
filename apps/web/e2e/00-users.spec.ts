/**
 * A user's whole life in the admin, on the real backend: created, mailed a password, changed,
 * disabled and enabled, given a new password, deleted. And what the list offers to whom.
 */
import { createUser, getUser, isApiProblem, type User } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Browser, Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { inboxOf, passwordIn } from './support/mail';
import { AUCTIONS_ADMIN_ROLE, seedRole, seedStaffUser } from './support/seed/users';
import { giveSessionTo, type ApiSession } from './support/session';

const USERS = `${ROUTES.admin}/users`;
const SEARCH = 'Search username, name, email or phone';
const USERS_ADMIN_ROLE = 'security.users.admin';
const RESET_MAIL = 'password has been reset';

/** A user to act on, made through the API. The mail of `oxneer.test` stays on this machine. */
async function newUser(
  administrator: ApiSession,
  details: { firstName: string; lastName: string; accountNonLocked?: boolean },
) {
  const username = uniqueName('e2e_acted');
  const emailId = `${username}@oxneer.test`;
  const { id } = await createUser(administrator.api, { username, emailId, ...details });
  if (!id) throw new Error('The backend answered no id for the new user.');
  return { id, username, emailId };
}

async function savedUser(administrator: ApiSession, id: string): Promise<User> {
  return (await getUser(administrator.api, id)).data;
}

/** The list with only this user in it. */
async function findInList(page: Page, username: string): Promise<Locator> {
  await page.goto(USERS);
  await page.getByLabel(SEARCH).fill(username);
  await page.getByLabel(SEARCH).press('Enter');
  const row = page.getByRole('row').filter({ hasText: `@${username}` });
  await expect(row).toHaveCount(1);
  return row;
}

async function openMenuOf(page: Page, username: string): Promise<Locator> {
  await page.getByRole('button', { name: `More actions for ${username}` }).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  return menu;
}

async function namesOfItems(menu: Locator): Promise<string[]> {
  const items = await menu.getByRole('menuitem').allTextContents();
  return items.map((item) => item.replace(/\(not available:.*\)$/, '').trim());
}

/** A second browser, signed in as `session`. */
async function browserOf(browser: Browser, baseURL: string | undefined, session: ApiSession) {
  const context = await browser.newContext({ baseURL });
  await giveSessionTo(context, session);
  return context.newPage();
}

test('a user is created, mailed a password, changed, disabled, enabled, given a new password and deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  test.setTimeout(120_000);
  await browseAs(seededAdministrator);
  const username = uniqueName('e2e_journey');
  const emailId = `${username}@oxneer.test`;
  const inbox = inboxOf(emailId);

  // Created.
  await page.goto(USERS);
  await page.getByRole('button', { name: 'Add user' }).filter({ visible: true }).click();
  await page.getByLabel(/^First name/).fill('Jaya');
  await page.getByLabel(/^Last name/).fill('Journey');
  await page.getByLabel(/^Username/).fill(username);
  await page.getByLabel(/^Email/).fill(emailId);
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(page.getByText(`@${username} created`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${USERS}$`));

  // The welcome mail carries the password the backend made.
  const welcome = await inbox.next();
  expect(welcome.text).toContain(username);
  const firstPassword = passwordIn(welcome);

  // Changed.
  const row = await findInList(page, username);
  await expect(row).toContainText('Jaya Journey');
  await page.getByRole('button', { name: `Edit ${username}` }).click();
  await expect(page.getByLabel(/^Last name/)).toHaveValue('Journey');
  await page.getByLabel(/^Last name/).fill('Travelled');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('User saved')).toBeVisible();

  // Disabled, from the row's menu.
  await findInList(page, username);
  await expect(row).toContainText('Jaya Travelled');
  await expect(row).toContainText('Active');
  const id = await findUserId(seededAdministrator, username);
  await (
    await openMenuOf(page, username)
  )
    .getByRole('menuitem', { name: 'Disable account' })
    .click();

  await expect(page.getByText(`@${username} disabled`)).toBeVisible();
  await expect(row).toContainText('Disabled');
  expect((await savedUser(seededAdministrator, id)).enabled).toBe(false);

  // Enabled again.
  await (
    await openMenuOf(page, username)
  )
    .getByRole('menuitem', { name: 'Enable account' })
    .click();

  await expect(page.getByText(`@${username} enabled`)).toBeVisible();
  await expect(row).toContainText('Active');
  expect((await savedUser(seededAdministrator, id)).enabled).toBe(true);

  // Given a new password, which is mailed.
  await (
    await openMenuOf(page, username)
  )
    .getByRole('menuitem', { name: 'Reset password' })
    .click();

  await expect(page.getByText(`A new password was emailed to @${username}`)).toBeVisible();
  const secondPassword = passwordIn(await inbox.next(RESET_MAIL));
  expect(secondPassword).not.toBe(firstPassword);

  // Deleted, after the fixed warning and the typed username.
  await (await openMenuOf(page, username)).getByRole('menuitem', { name: 'Delete user…' }).click();
  const confirmation = page.getByRole('alertdialog', { name: 'Delete this user' });
  await expect(confirmation).toContainText(
    `Delete Jaya Travelled (${username})? They can no longer sign in. This can’t be undone, and the username ${username} can never be used again. Their email and mobile number become free for a new account. If they take part in an auction that has not finished, are owed a refund or are named as an auctioneer, those records stay, but they can no longer act on them or get emails about them.`,
  );
  const confirm = confirmation.getByRole('button', { name: 'Delete user' });
  await expect(confirm).toBeDisabled();
  await confirmation.getByRole('textbox').fill(username);
  await confirm.click();

  await expect(page.getByText(`@${username} deleted`)).toBeVisible();
  await expect(
    page.getByText('No users match these filters').filter({ visible: true }),
  ).toBeVisible();
  const gone = await getUser(seededAdministrator.api, id).catch((problem: unknown) => problem);
  expect(isApiProblem(gone) && gone.code).toBe('user-not-found');
});

test('a locked account is unlocked from its row', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const locked = await newUser(seededAdministrator, {
    firstName: 'Lata',
    lastName: 'Locked',
    accountNonLocked: false,
  });
  const free = await newUser(seededAdministrator, { firstName: 'Fay', lastName: 'Free' });

  const row = await findInList(page, locked.username);
  await expect(row).toContainText('Locked');
  await (
    await openMenuOf(page, locked.username)
  )
    .getByRole('menuitem', { name: 'Unlock account' })
    .click();

  await expect(page.getByText(`@${locked.username} unlocked`)).toBeVisible();
  await expect(row).toContainText('Active');
  expect((await savedUser(seededAdministrator, locked.id)).accountNonLocked).toBe(true);

  // An account that is not locked has nothing to unlock.
  await findInList(page, free.username);
  const menu = await openMenuOf(page, free.username);
  expect(await namesOfItems(menu)).toEqual([
    'View details',
    'Manage access',
    'Reset password',
    'Disable account',
    'Delete user…',
  ]);
});

test('an open row menu stays open while the list is read again', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const user = await newUser(seededAdministrator, { firstName: 'Mena', lastName: 'Menu' });
  await findInList(page, user.username);
  const menu = await openMenuOf(page, user.username);
  const item = menu.getByRole('menuitem', { name: 'Disable account' });
  const sameItem = await item.elementHandle();

  // Coming back to the window makes the list read again, as its 30 seconds do.
  const readAgain = page.waitForResponse(
    (answer) => answer.url().includes('/api/v1/users?') && answer.request().method() === 'GET',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await readAgain;
  await page.waitForTimeout(500);

  await expect(menu).toBeVisible();
  // Not a menu that closed and opened again: the very item that was there.
  expect(await sameItem?.evaluate((element) => element.isConnected)).toBe(true);
  await item.click();
  await expect(page.getByText(`@${user.username} disabled`)).toBeVisible();
});

test('someone who may change users but not delete them sees no delete', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_users_editor',
    label: 'Users editor of a test',
    permissions: [P.users.read, P.users.updateBasic, P.users.enableDisable],
  });
  const editor = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_userseditor',
    firstName: 'Edna',
    lastName: 'Editor',
    role,
  });
  const user = await newUser(seededAdministrator, { firstName: 'Kept', lastName: 'Undeleted' });
  await browseAs(editor.session);
  // The pages ask the backend for nothing this viewer may not have.
  const refusedToThePage: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });

  await findInList(page, user.username);

  // No creating, no deleting, no new password, no access: only what the role holds.
  await expect(page.getByRole('button', { name: 'Add user' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Edit ${user.username}` })).toBeVisible();
  const menu = await openMenuOf(page, user.username);
  expect(await namesOfItems(menu)).toEqual(['View details', 'Disable account']);

  // What is offered works for them.
  await menu.getByRole('menuitem', { name: 'Disable account' }).click();
  await expect(page.getByText(`@${user.username} disabled`)).toBeVisible();
  expect((await savedUser(seededAdministrator, user.id)).enabled).toBe(false);

  // The page of the user offers no delete either, and the edit form has no danger zone.
  await page.goto(`${USERS}/${user.id}/view`);
  await expect(page.getByRole('heading', { name: 'Kept Undeleted' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit user' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset password' })).toHaveCount(0);
  // Bank accounts have a permission of their own, which this role does not hold.
  await expect(page.getByRole('tab', { name: 'Access' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Bank accounts/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Bank accounts' })).toHaveCount(0);
  await page.getByRole('button', { name: `More actions for ${user.username}` }).click();
  expect(await namesOfItems(page.getByRole('menu'))).toEqual(['Enable account']);
  await page.keyboard.press('Escape');

  await page.goto(`${USERS}/${user.id}/edit`);
  await expect(page.getByLabel(/^First name/)).toHaveValue('Kept');
  await expect(page.getByRole('heading', { name: 'Danger zone' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reset password' })).toHaveCount(0);
  expect(refusedToThePage).toEqual([]);
  // The backend agrees: it is not this screen alone that holds them back.
  const refused = await editor.session.api
    .DELETE('/api/v1/users/{id}', { params: { path: { id: user.id } } })
    .catch((problem: unknown) => problem);
  expect(isApiProblem(refused) && refused.status).toBe(403);
});

/**
 * Of the permissions that change users the least is mailing a new password. Everything else
 * that changes a user is not offered, inside the menu and outside.
 */
test('someone who may only mail a new password is offered nothing else that changes a user', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_password_desk',
    label: 'Password desk of a test',
    permissions: [P.users.read, P.users.resetPassword],
  });
  const desk = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_passworddesk',
    firstName: 'Dana',
    lastName: 'Desk',
    role,
  });
  const user = await newUser(seededAdministrator, { firstName: 'Only', lastName: 'Reset' });
  await browseAs(desk.session);

  // The row: no edit button, and a menu of the two things they may do.
  await findInList(page, user.username);
  await expect(page.getByRole('button', { name: `Edit ${user.username}` })).toHaveCount(0);
  const menu = await openMenuOf(page, user.username);
  expect(await namesOfItems(menu)).toEqual(['View details', 'Reset password']);

  // The drawer: the reset at its end, no edit, and no "Manage" beside the access.
  await menu.getByRole('menuitem', { name: 'View details' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('button', { name: 'Reset password' })).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Edit user' })).toHaveCount(0);
  await expect(drawer.getByRole('button', { name: 'Manage' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);

  // Several selected: nothing can be done to them at once.
  await page.getByRole('checkbox', { name: 'Select all on page' }).check();
  const bar = page.getByRole('region', { name: 'Bulk actions' });
  await expect(bar).toContainText('1 selected');
  await expect(bar.getByRole('button', { name: 'Enable' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: 'Disable' })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: 'Assign role…' })).toHaveCount(0);

  // The page of the user: the reset as a button, no edit, and no menu, as nothing is left for it.
  await page.goto(`${USERS}/${user.id}/view`);
  await expect(page.getByRole('heading', { name: 'Only Reset' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reset password' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit user' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Edit', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Manage access' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `More actions for ${user.username}` })).toHaveCount(
    0,
  );
});

/**
 * The list never shows the signed-in user themself: the backend leaves the caller out. Their own
 * account is reached by its address, and there the delete is shown, disabled, with its reason.
 */
test('on one’s own account the delete is shown disabled, with the reason', async ({
  browser,
  baseURL,
  seededAdministrator,
}) => {
  const administrator = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_ownaccount',
    firstName: 'Olive',
    lastName: 'Ownaccount',
    role: USERS_ADMIN_ROLE,
  });
  const self = await findUserId(seededAdministrator, administrator.username);
  const page = await browserOf(browser, baseURL, administrator.session);
  let deletesSent = 0;
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deletesSent += 1;
  });

  // Not in the list, whatever is searched.
  await page.goto(USERS);
  await page.getByLabel(SEARCH).fill(administrator.username);
  await page.getByLabel(SEARCH).press('Enter');
  await expect(
    page.getByText('No users match these filters').filter({ visible: true }),
  ).toBeVisible();

  await page.goto(`${USERS}/${self}/view`);
  await expect(page.getByRole('heading', { name: 'Olive Ownaccount' })).toBeVisible();
  const menu = await openMenuOf(page, administrator.username);
  const deletion = menu.getByRole('menuitem', { name: /Delete user…/ });

  await expect(deletion).toHaveAttribute('aria-disabled', 'true');
  await expect(deletion).toContainText('(not available: You can’t delete your own account)');
  // Choosing it neither closes the menu nor deletes. Forced: Playwright waits for an enabled item.
  await deletion.click({ force: true });
  await expect(menu).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // The same on the edit form of one's own account.
  await page.goto(`${USERS}/${self}/edit`);
  await expect(page.getByLabel(/^First name/)).toHaveValue('Olive');
  await expect(page.getByRole('button', { name: 'Delete user…' })).toBeDisabled();
  await expect(page.getByText('You can’t delete your own account')).toBeVisible();
  expect(deletesSent).toBe(0);

  // The reason is the backend's own rule.
  const refused = await administrator.session.api
    .DELETE('/api/v1/users/{id}', { params: { path: { id: self } } })
    .catch((problem: unknown) => problem);
  expect(isApiProblem(refused) && refused.code).toBe('user-self-delete-not-allowed');
  await page.context().close();
});

async function findUserId(session: ApiSession, username: string): Promise<string> {
  const { data } = await session.api.GET('/api/v1/users', {
    params: { query: { phrases: [username] } },
  });
  const id = data?.content.find((user) => user.username === username)?.id;
  if (!id) throw new Error(`No user ${username} in the list.`);
  return id;
}

test('a password reset from the edit form keeps what is typed, and the form saves afterwards', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const user = await newUser(seededAdministrator, { firstName: 'Rita', lastName: 'Reset' });
  const inbox = inboxOf(user.emailId);

  await page.goto(`${USERS}/${user.id}/edit`);
  await expect(page.getByLabel(/^First name/)).toHaveValue('Rita');
  await page.getByLabel(/^Last name/).fill('Typed');
  await page.getByRole('button', { name: 'Reset password' }).click();

  await expect(page.getByText(`A new password was emailed to @${user.username}`)).toBeVisible();
  // The welcome mail may be on its way still, so the reset's mail is asked for by its subject.
  expect(passwordIn(await inbox.next(RESET_MAIL))).not.toBe('');
  // The reset moved the user's version. The form took it: it does not blame somebody else,
  // and what was typed is saved without a conflict.
  await expect(page.getByLabel(/^Last name/)).toHaveValue('Typed');
  await expect(page.getByText(/changed this user/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByText('User saved')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect((await savedUser(seededAdministrator, user.id)).lastName).toBe('Typed');
});

test('several users are disabled at once, the change is undone, and a role is given to them', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const family = uniqueName('e2e_bulk').replace('.', '');
  const made = await Promise.all(
    ['one', 'two'].map(async (which) => {
      const username = `${family}.${which}`;
      const { id } = await createUser(seededAdministrator.api, {
        username,
        emailId: `${username}@oxneer.test`,
        firstName: 'Bulk',
        lastName: which === 'one' ? 'One' : 'Two',
      });
      return { id: id ?? '', username };
    }),
  );

  await page.goto(USERS);
  await page.getByLabel(SEARCH).fill(family);
  await page.getByLabel(SEARCH).press('Enter');
  await expect(page.getByRole('row').filter({ hasText: family })).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Select all' }).check();
  const bar = page.getByRole('region', { name: 'Bulk actions' });
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Disable' }).click();

  await expect(page.getByText('2 users disabled')).toBeVisible();
  for (const user of made) {
    expect((await savedUser(seededAdministrator, user.id)).enabled).toBe(false);
  }

  await page.getByRole('button', { name: 'Undo' }).click();

  await expect(page.getByText('2 users enabled')).toBeVisible();
  for (const user of made) {
    expect((await savedUser(seededAdministrator, user.id)).enabled).toBe(true);
  }

  // A role for both, added to what each has.
  const { data: roles } = await seededAdministrator.api.GET('/api/v1/roles');
  const role = roles?.find((candidate) => candidate.name === AUCTIONS_ADMIN_ROLE);
  if (!role?.label) throw new Error(`The backend has no role "${AUCTIONS_ADMIN_ROLE}".`);
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('button', { name: 'Assign role…' }).click();
  await page.getByRole('menuitem', { name: role.label, exact: true }).click();

  await expect(page.getByText(`${role.label} assigned to 2 users`)).toBeVisible();
  for (const user of made) {
    const names = ((await savedUser(seededAdministrator, user.id)).roles ?? []).map(
      (held) => held.name,
    );
    expect(names).toContain(AUCTIONS_ADMIN_ROLE);
  }
});

/**
 * What the backend lets a person read, the admin shows them: an auctioneer holds
 * `security.users.read`, because an auction is shown with its auctioneers. They read the list and
 * a user's page, and are offered nothing that changes a user.
 */
test('an auctioneer starts at the auctions, reads the users, and is offered no change of one', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const user = await newUser(seededAdministrator, { firstName: 'Read', lastName: 'Only' });
  await browseAs(auctioneer.session);
  const refusedToThePage: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });

  // Their work is the auctions, so the admin opens there, though Users comes first.
  await page.goto(ROUTES.admin);
  await expect(page).toHaveURL(/\/admin\/auctions$/);

  await findInList(page, user.username);
  await expect(page.getByRole('button', { name: 'Add user' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Edit ${user.username}` })).toHaveCount(0);
  const menu = await openMenuOf(page, user.username);
  expect(await namesOfItems(menu)).toEqual(['View details']);
  await page.keyboard.press('Escape');

  await page.goto(`${USERS}/${user.id}/view`);
  await expect(page.getByRole('heading', { name: 'Read Only' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit user' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reset password' })).toHaveCount(0);
  expect(refusedToThePage).toEqual([]);

  // The form to add a user is not theirs.
  await page.goto(`${USERS}/new`);
  await expect(page.getByText('You don’t have access to this page')).toBeVisible();
  await expect(page.getByLabel(/^First name/)).toHaveCount(0);
});
