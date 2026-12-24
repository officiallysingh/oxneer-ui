/**
 * The form that creates and changes a user, on the real backend: a change carries the version
 * the form holds, a refusal is shown where it belongs, and roles are offered only to a viewer
 * who may give them.
 */
import { createUser, getUser, listUsers, type User } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Browser, Locator, Page, Request } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { seedStaffUser } from './support/seed/users';
import { giveSessionTo, type ApiSession } from './support/session';

const USERS = `${ROUTES.admin}/users`;
const USERS_ADMIN_ROLE = 'security.users.admin';
const NO_SUCH_USER = '000000000000000000000000';
const PROFILE_PICTURE_MAX_BYTES = 100 * 1024;

const editPathOf = (id: string) => `${USERS}/${id}/edit`;
const firstName = (page: Page) => page.getByLabel(/^First name/);
const lastName = (page: Page) => page.getByLabel(/^Last name/);
const email = (page: Page) => page.getByLabel(/^Email/);
const mobile = (page: Page) => page.locator('#user-mobileNo');
const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });
const fieldOf = (page: Page, field: string) => page.locator(`#user-${field}-field`);

/** A user to change, made through the API. The mail of `oxneer.test` stays on this machine. */
async function newUser(
  administrator: ApiSession,
  details: { firstName: string; lastName: string; mobileNo?: string },
) {
  const username = uniqueName('e2e_form');
  const emailId = `${username}@oxneer.test`;
  const { id } = await createUser(administrator.api, { username, emailId, ...details });
  if (!id) throw new Error('The backend answered no id for the new user.');
  return { id, username, emailId };
}

/** A mobile number nobody has: no two users may share one. */
function newMobileNumber(): string {
  return `9${Math.floor(100_000_000 + Math.random() * 899_999_999)}`;
}

async function savedUser(administrator: ApiSession, id: string): Promise<User> {
  return (await getUser(administrator.api, id)).data;
}

interface Write {
  method: string;
  path: string;
  body: Record<string, unknown>;
}

/**
 * Makes the page keep a copy of what it sends. The app sends a `Request` object, and the body of
 * one is not readable by Playwright. Nothing is changed or answered here: the request goes to
 * the backend as it is.
 */
async function keepWrites(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const writes: unknown[] = [];
    Object.assign(window, { writesKept: writes });
    const send = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const copy = input instanceof Request ? input.clone() : new Request(input, init);
      if (copy.method !== 'GET') {
        void copy.text().then((text) =>
          writes.push({
            method: copy.method,
            path: new URL(copy.url).pathname,
            body: text ? JSON.parse(text) : null,
          }),
        );
      }
      return send(input, init);
    };
  });
}

async function lastWriteOf(page: Page, method: string, path: string): Promise<Write | undefined> {
  const writes = await page.evaluate(
    () => (window as unknown as { writesKept: Write[] }).writesKept,
  );
  return writes.findLast((write) => write.method === method && write.path === path);
}

/** A second browser, signed in as `session`. */
async function anotherBrowser(browser: Browser, baseURL: string | undefined, session: ApiSession) {
  const context = await browser.newContext({ baseURL });
  await giveSessionTo(context, session);
  const page = await context.newPage();
  await keepWrites(page);
  return page;
}

function isWrite(method: string, path: string) {
  return (request: Request) =>
    request.method() === method && new URL(request.url()).pathname === path;
}

/** The change the page sends when `act` is done, with the backend's answer to it. */
async function changeSentBy(page: Page, id: string, act: () => Promise<void>) {
  const path = `/api/v1/users/${id}`;
  const sent = page.waitForRequest(isWrite('PATCH', path));
  await act();
  const request = await sent;
  const answer = await request.response();
  return {
    body: (await lastWriteOf(page, 'PATCH', path))?.body ?? {},
    ifMatch: request.headers()['if-match'],
    status: answer?.status(),
  };
}

/**
 * A picture far over the backend's limit: an uncompressed bitmap of 700 by 700 dots, about
 * 1.4 MB, with a colour gradient.
 */
function largeBitmap(): Buffer {
  const side = 700;
  const rowBytes = side * 3 + ((4 - ((side * 3) % 4)) % 4);
  const header = Buffer.alloc(54);
  header.write('BM');
  header.writeUInt32LE(54 + rowBytes * side, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(side, 18);
  header.writeInt32LE(side, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(24, 28);
  header.writeUInt32LE(rowBytes * side, 34);

  const dots = Buffer.alloc(rowBytes * side);
  for (let row = 0; row < side; row += 1) {
    for (let column = 0; column < side; column += 1) {
      const at = row * rowBytes + column * 3;
      dots[at] = (row * 255) / side;
      dots[at + 1] = (column * 255) / side;
      dots[at + 2] = 160;
    }
  }
  return Buffer.concat([header, dots]);
}

function bytesOfDataUrl(dataUrl: string): number {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64').length;
}

async function pickRole(page: Page, roleName: string): Promise<Locator> {
  const roles = page.getByRole('combobox', { name: /^Roles/ });
  await roles.click();
  await page.getByLabel('Search roles...').fill(roleName);
  await page.getByRole('option').filter({ hasText: roleName }).click();
  await page.keyboard.press('Escape');
  return roles;
}

test.beforeEach(async ({ page, seededAdministrator, browseAs }) => {
  await browseAs(seededAdministrator);
  await keepWrites(page);
});

test('two browsers change one user: the first save goes through, the second is refused and saves after "reload and keep"', async ({
  page,
  browser,
  baseURL,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Edith', lastName: 'Opened' });
  const second = await anotherBrowser(browser, baseURL, seededAdministrator);
  await page.goto(editPathOf(user.id));
  await second.goto(editPathOf(user.id));
  await expect(firstName(page)).toHaveValue('Edith');
  await expect(firstName(second)).toHaveValue('Edith');
  await expect(save(page)).toBeDisabled();

  await firstName(page).fill('Edwina');
  const first = await changeSentBy(page, user.id, () => save(page).click());

  // Only what was changed is sent, with the version the form was opened with.
  expect(first).toEqual({ body: { firstName: 'Edwina' }, ifMatch: '"0"', status: 200 });
  await expect(page.getByText('User saved')).toBeVisible();
  await expect(page.getByText('No unsaved changes')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Edwina Opened' })).toBeVisible();

  await lastName(second).fill('Second');
  const refused = await changeSentBy(second, user.id, () => save(second).click());

  expect(refused).toEqual({ body: { lastName: 'Second' }, ifMatch: '"0"', status: 409 });
  const conflict = second.getByRole('alertdialog', { name: 'Someone else changed this user' });
  await expect(conflict).toBeVisible();
  expect((await savedUser(seededAdministrator, user.id)).lastName).toBe('Opened');

  await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();

  // The first browser's change is there, and what was typed here is still to be saved.
  await expect(conflict).toBeHidden();
  await expect(firstName(second)).toHaveValue('Edwina');
  await expect(lastName(second)).toHaveValue('Second');
  await expect(second.getByText('1 unsaved change · Last name')).toBeVisible();

  const again = await changeSentBy(second, user.id, () => save(second).click());

  expect(again).toEqual({ body: { lastName: 'Second' }, ifMatch: '"1"', status: 200 });
  await expect(second.getByText('User saved')).toBeVisible();
  expect(await savedUser(seededAdministrator, user.id)).toMatchObject({
    firstName: 'Edwina',
    lastName: 'Second',
  });
  await second.context().close();
});

test('"discard my changes" takes the other person’s version', async ({
  page,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Dina', lastName: 'Opened' });
  await page.goto(editPathOf(user.id));
  await expect(firstName(page)).toHaveValue('Dina');

  // Somebody else changes the user while the form is open.
  const opened = await getUser(seededAdministrator.api, user.id);
  await seededAdministrator.api.PATCH('/api/v1/users/{id}', {
    params: { path: { id: user.id }, header: { 'If-Match': opened.etag } },
    body: { lastName: 'Elsewhere' },
  });
  await firstName(page).fill('Diana');
  await save(page).click();

  const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this user' });
  await conflict.getByRole('button', { name: 'Discard my changes' }).click();

  await expect(conflict).toBeHidden();
  await expect(firstName(page)).toHaveValue('Dina');
  await expect(lastName(page)).toHaveValue('Elsewhere');
  await expect(save(page)).toBeDisabled();
  expect((await savedUser(seededAdministrator, user.id)).firstName).toBe('Dina');
});

test('a form left open says that the user was changed elsewhere, and reloads keeping what was typed', async ({
  page,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Nina', lastName: 'Opened' });
  await page.goto(editPathOf(user.id));
  await expect(firstName(page)).toHaveValue('Nina');
  await firstName(page).fill('Nadia');

  const opened = await getUser(seededAdministrator.api, user.id);
  await seededAdministrator.api.PATCH('/api/v1/users/{id}', {
    params: { path: { id: user.id }, header: { 'If-Match': opened.etag } },
    body: { lastName: 'Elsewhere' },
  });
  // The tab is looked at again: the page reads what it shows once more.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));

  // The form is told, and is not refilled by itself.
  const notice = page.getByRole('status').filter({ hasText: 'Someone else changed this user.' });
  await expect(notice).toBeVisible();
  await expect(firstName(page)).toHaveValue('Nadia');
  await expect(lastName(page)).toHaveValue('Opened');

  await notice.getByRole('button', { name: /keep/i }).click();

  await expect(notice).toBeHidden();
  await expect(firstName(page)).toHaveValue('Nadia');
  await expect(lastName(page)).toHaveValue('Elsewhere');
  const change = await changeSentBy(page, user.id, () => save(page).click());

  expect(change).toEqual({ body: { firstName: 'Nadia' }, ifMatch: '"1"', status: 200 });
});

test('what the backend refuses in a change is shown at its field', async ({
  page,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Vera', lastName: 'Checked' });
  await page.goto(editPathOf(user.id));
  await expect(email(page)).toHaveValue(user.emailId);

  // The form's own rule: no request is sent.
  await lastName(page).fill('Ch3cked');
  await save(page).click();

  await expect(fieldOf(page, 'lastName')).toContainText(
    'Use letters only, with one space between names',
  );
  await expect(page.getByRole('alert').filter({ hasText: 'Fix 1 field' })).toBeVisible();
  await lastName(page).fill('Checked');

  // An address the form takes and the backend does not: two dots in a row.
  await email(page).fill('vera..checked@oxneer.test');
  await expect(fieldOf(page, 'emailId')).toContainText(
    'Vera Checked is signed out and must verify the new address before signing in again.',
  );
  const refused = await changeSentBy(page, user.id, () => save(page).click());

  expect(refused.status).toBe(400);
  await expect(fieldOf(page, 'emailId')).toContainText('must be a well-formed email address');
  await expect(email(page)).toHaveAttribute('aria-invalid', 'true');
  expect((await savedUser(seededAdministrator, user.id)).emailId).toBe(user.emailId);

  // An address and a number another user has: the backend names no field, the form finds them.
  const othersMobile = newMobileNumber();
  const other = await newUser(seededAdministrator, {
    firstName: 'Olga',
    lastName: 'Other',
    mobileNo: othersMobile,
  });
  await email(page).fill(other.emailId);
  await mobile(page).fill(othersMobile);
  const duplicate = await changeSentBy(page, user.id, () => save(page).click());

  expect(duplicate.status).toBe(409);
  await expect(fieldOf(page, 'emailId')).toContainText(
    'Another user already has this email address',
  );
  await expect(fieldOf(page, 'mobileNo')).toContainText(
    'Another user already has this mobile number',
  );
  await mobile(page).fill('');

  await fieldOf(page, 'emailId').getByRole('button', { name: 'Undo' }).click();

  await expect(email(page)).toHaveValue(user.emailId);
  await expect(save(page)).toBeDisabled();
});

test('a user is created with what the creation takes, and a taken username or email is told at its field', async ({
  page,
  seededAdministrator,
}) => {
  const taken = await newUser(seededAdministrator, { firstName: 'Tara', lastName: 'Taken' });
  const username = uniqueName('e2e_made');
  await page.goto(`${USERS}/new`);

  await firstName(page).fill('Nora');
  await lastName(page).fill('Made');
  await expect(page.getByText('Suggestions:')).toBeVisible();

  const usernameField = page.getByLabel(/^Username/);
  await usernameField.fill(taken.username);
  await expect(fieldOf(page, 'username')).toContainText(`@${taken.username} is taken`);
  await usernameField.fill(username);
  await expect(fieldOf(page, 'username')).toContainText('Available');
  await expect(
    page.getByText(
      'A password is emailed to the user. They verify their email and choose their own password at their first sign-in.',
    ),
  ).toBeVisible();

  // The username is free and the email is not: the backend refuses, and the form finds which.
  await email(page).fill(taken.emailId);
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(fieldOf(page, 'emailId')).toContainText(
    'Another user already has this email address',
  );

  await email(page).fill(`${username}@oxneer.test`);
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(page.getByText(`@${username} created`)).toBeVisible();
  // No flag the creation does not know, and no role the person did not choose.
  expect((await lastWriteOf(page, 'POST', '/api/v1/users'))?.body).toEqual({
    username,
    emailId: `${username}@oxneer.test`,
    firstName: 'Nora',
    lastName: 'Made',
    enabled: true,
  });
  await expect(page).toHaveURL(new RegExp(`${USERS}$`));
  const { content } = await listUsers(seededAdministrator.api, { phrases: [username] });
  expect(content).toMatchObject([
    { username, firstName: 'Nora', enabled: true, emailIdVerified: false },
  ]);
});

test('roles are offered to the administrator who may give them, and not to another users administrator', async ({
  page,
  browser,
  baseURL,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Rita', lastName: 'Roled' });
  await page.goto(editPathOf(user.id));
  await expect(page.getByRole('heading', { name: 'Access' })).toBeVisible();

  await pickRole(page, 'auctions.admin');
  const change = await changeSentBy(page, user.id, () => save(page).click());

  expect(change.status).toBe(200);
  expect(Object.keys(change.body)).toEqual(['roles']);
  await expect(page.getByText('User saved')).toBeVisible();
  const withRole = await savedUser(seededAdministrator, user.id);
  expect(withRole.roles?.map((role) => role.name)).toEqual(['auctions.admin']);

  // Somebody who administers users, and is neither the superadmin nor a system user.
  const usersAdministrator = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_usersadmin',
    firstName: 'Uma',
    lastName: 'Usersadmin',
    role: USERS_ADMIN_ROLE,
  });
  const theirs = await anotherBrowser(browser, baseURL, usersAdministrator.session);
  await theirs.goto(editPathOf(user.id));

  await expect(firstName(theirs)).toHaveValue('Rita');
  await expect(theirs.getByRole('heading', { name: 'Access' })).toHaveCount(0);
  await expect(theirs.getByRole('combobox', { name: /^Roles/ })).toHaveCount(0);

  // What they may change they can save, and the roles stay as they are.
  await lastName(theirs).fill('Renamed');
  const theirChange = await changeSentBy(theirs, user.id, () => save(theirs).click());

  expect(theirChange).toMatchObject({ body: { lastName: 'Renamed' }, status: 200 });
  const renamed = await savedUser(seededAdministrator, user.id);
  expect(renamed.lastName).toBe('Renamed');
  expect(renamed.roles?.map((role) => role.name)).toEqual(['auctions.admin']);

  await theirs.goto(`${USERS}/new`);

  await expect(theirs.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await expect(theirs.getByRole('heading', { name: 'Access' })).toHaveCount(0);
  await theirs.context().close();
});

test('a large picture is made small enough for the backend, saved, shown and taken away again', async ({
  page,
  seededAdministrator,
}) => {
  const user = await newUser(seededAdministrator, { firstName: 'Petra', lastName: 'Pictured' });
  await page.goto(editPathOf(user.id));
  await expect(firstName(page)).toHaveValue('Petra');

  await page.getByRole('button', { name: 'Change profile picture' }).click();
  const picker = page.getByRole('dialog', { name: 'Upload profile picture' });
  await picker
    .locator('input[type="file"]')
    .setInputFiles({ name: 'large.bmp', mimeType: 'image/bmp', buffer: largeBitmap() });
  await expect(picker.getByAltText('Preview')).toBeVisible();
  await picker.getByRole('button', { name: 'Apply' }).click();
  const withPicture = await changeSentBy(page, user.id, () => save(page).click());

  expect(withPicture.status).toBe(200);
  const sent = String(withPicture.body.profilePicture);
  expect(sent).toMatch(/^data:image\/jpeg;base64,/);
  expect(bytesOfDataUrl(sent)).toBeLessThanOrEqual(PROFILE_PICTURE_MAX_BYTES);
  const pictured = await savedUser(seededAdministrator, user.id);
  expect(pictured.profilePictureUrl).toContain(`/users/${user.username}/profile-picture`);

  // After a reload the form shows the picture the backend keeps.
  await page.reload();
  const saved = page.getByRole('button', { name: 'Change profile picture' }).getByRole('img');
  await expect(saved).toHaveAttribute(
    'src',
    new RegExp(`${pictured.profilePictureUrl ?? ''}`.replace('?', '\\?')),
  );
  await expect
    .poll(() => saved.evaluate((picture: HTMLImageElement) => picture.naturalWidth))
    .toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Change profile picture' }).click();
  await picker.getByRole('button', { name: 'Remove' }).click();
  const withoutPicture = await changeSentBy(page, user.id, () => save(page).click());

  expect(withoutPicture).toMatchObject({ body: { profilePicture: '' }, status: 200 });
  expect((await savedUser(seededAdministrator, user.id)).profilePictureUrl).toBeNull();
});

test('a user that is not there is told so, with the way back', async ({ page }) => {
  await page.goto(editPathOf(NO_SUCH_USER));

  await expect(page.getByText('This user was not found')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to users' })).toHaveAttribute('href', USERS);

  await page.goto(`${USERS}/${NO_SUCH_USER}/view`);

  await expect(page.getByText('This user was not found')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to users' })).toHaveAttribute('href', USERS);
});
