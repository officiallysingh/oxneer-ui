/**
 * Roles, on the real backend: a role needs a permission, a change carries the version it was read
 * at, a change on a replaced version opens the conflict dialog, and whoever is not the superadmin
 * or a system-level user sees the screen read-only.
 *
 * Every test works on a role of its own. No role a user of another run holds is changed: other
 * permissions and a delete sign its holders out.
 */
import {
  createRole,
  deleteRole,
  getRole,
  listPermissions,
  listRoles,
  updateRole,
  type Role,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { isWrite, refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const ROLES = `${ROUTES.admin}/roles`;
const SIGNS_OUT = 'Everyone who holds this role is signed out and has to sign in again.';

const label = (page: Page) => page.getByLabel(/^Label/);
const name = (page: Page) => page.getByLabel(/^Name/);
const description = (page: Page) => page.getByLabel(/^Description/);
const sheet = (page: Page) => page.getByRole('dialog');
const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });

/**
 * The names of the roles the test under way made: each is deleted when the test has ended,
 * however it ended. The roles are read whole by every list and picker, in everybody's database.
 */
const namesOfMadeRoles: string[] = [];

test.afterEach(async ({ seededAdministrator }) => {
  const names = namesOfMadeRoles.splice(0);
  if (names.length === 0) return;
  const { api } = seededAdministrator;
  for (const role of await listRoles(api)) {
    if (!names.includes(role.name)) continue;
    // Gone already where the test deleted it itself.
    await deleteRole(api, role.id).catch(() => undefined);
  }
});

/** What a new role of a test is called: each of the three must be unique among all roles. */
function newRoleTexts(purpose: string) {
  // A role's name takes letters, dots, hyphens and underscores, and no digit.
  const roleName = uniqueName('journey.roles');
  namesOfMadeRoles.push(roleName);
  const letters = roleName.split('.').at(-1);
  return {
    name: roleName,
    label: `${purpose} ${letters}`,
    description: `${purpose} ${letters}, made by a test run`,
  };
}

async function idOfPermission(administrator: ApiSession, permission: string): Promise<string> {
  const known = await listPermissions(administrator.api);
  const id = known.find((candidate) => candidate.name === permission)?.id;
  if (!id) throw new Error(`The backend has no permission "${permission}".`);
  return id;
}

/** A role to change, made through the API, holding "View Banks". */
async function newRole(administrator: ApiSession, purpose: string) {
  const texts = newRoleTexts(purpose);
  const { id } = await createRole(administrator.api, {
    ...texts,
    permissions: [await idOfPermission(administrator, P.banks.read)],
  });
  if (!id) throw new Error('The backend answered no id for the new role.');
  return { id, ...texts };
}

async function savedRole(administrator: ApiSession, id: string): Promise<Role> {
  return (await getRole(administrator.api, id)).data;
}

const permissionNamesOf = (role: Role) =>
  (role.permissions ?? []).map((permission) => permission.name).sort();

/** The list with only this role in it. */
async function findInList(page: Page, roleLabel: string): Promise<Locator> {
  await page.goto(ROLES);
  await page.getByLabel('Search roles').fill(roleLabel);
  const row = page.getByRole('row').filter({ hasText: roleLabel });
  await expect(row).toHaveCount(1);
  return row;
}

/** The change the page sends when `act` is done: its version, and the backend's answer to it. */
async function changeSentBy(page: Page, id: string, act: () => Promise<void>) {
  const sent = page.waitForRequest(isWrite('PATCH', `/api/v1/roles/${id}`));
  await act();
  const request = await sent;
  const answer = await request.response();
  return { ifMatch: request.headers()['if-match'], status: answer?.status() };
}

test('a role is created only with a permission, changed with its version, and deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const texts = newRoleTexts('Journey role');
  await browseAs(seededAdministrator);
  const created: string[] = [];
  page.on('request', (request) => {
    if (isWrite('POST', '/api/v1/roles')(request)) created.push(request.url());
  });

  await page.goto(ROLES);
  await page.getByRole('button', { name: 'New role' }).click();
  await label(page).fill(texts.label);
  // The name follows the label: letters only, with dots.
  await expect(name(page)).toHaveValue(`journey.role.${texts.label.split(' ').at(-1)}`);
  await description(page).fill(texts.description);

  // Without a permission the role is not sent.
  await sheet(page).getByRole('button', { name: 'Create role' }).click();
  await expect(sheet(page).getByText('Choose at least one permission').first()).toBeVisible();
  expect(created).toEqual([]);

  await sheet(page).getByRole('checkbox', { name: 'View Banks' }).check();
  await sheet(page).getByRole('button', { name: 'Create role' }).click();

  await expect(page.getByText(`${texts.label} created`)).toBeVisible();
  await expect(sheet(page)).toBeHidden();
  const role = (await listRoles(seededAdministrator.api)).find(
    (candidate) => candidate.label === texts.label,
  );
  expect(role && permissionNamesOf(role)).toEqual([P.banks.read]);
  if (!role) return;

  // A change of the label carries the version the form was filled from, and signs nobody out.
  const row = await findInList(page, texts.label);
  await row.getByRole('button', { name: `Edit ${texts.label}` }).click();
  await expect(label(page)).toHaveValue(texts.label);
  await label(page).fill(`${texts.label} renamed`);
  const renamed = await changeSentBy(page, role.id, () => save(page).click());

  expect(renamed).toEqual({ ifMatch: '"0"', status: 200 });
  await expect(page.getByText('Role saved')).toBeVisible();
  expect((await savedRole(seededAdministrator, role.id)).label).toBe(`${texts.label} renamed`);

  // Other permissions sign the holders out: the form says so before it saves.
  await sheet(page).getByRole('checkbox', { name: 'Create Banks' }).check();
  await save(page).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText(SIGNS_OUT);
  const widened = await changeSentBy(page, role.id, () =>
    confirmation.getByRole('button', { name: 'Save changes' }).click(),
  );

  expect(widened).toEqual({ ifMatch: '"1"', status: 200 });
  expect(permissionNamesOf(await savedRole(seededAdministrator, role.id))).toEqual([
    P.banks.create,
    P.banks.read,
  ]);

  // Deleting says what it does to the holders, and the role is gone afterwards.
  await expect(confirmation).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await page.getByRole('button', { name: `More actions for ${texts.label} renamed` }).click();
  await page.getByRole('menuitem', { name: 'Delete role…' }).click();
  const deletion = page.getByRole('alertdialog');
  await expect(deletion).toContainText(SIGNS_OUT);
  await deletion.getByRole('button', { name: 'Delete role' }).click();

  await expect(page.getByText(`${texts.label} renamed deleted`)).toBeVisible();
  await expect(getRole(seededAdministrator.api, role.id)).rejects.toMatchObject({ status: 404 });
});

test('a change on a version someone else replaced opens the conflict dialog, and saves after a reload', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const role = await newRole(seededAdministrator, 'Conflict role');
  await browseAs(seededAdministrator);
  await page.goto(`${ROLES}?edit=${role.id}`);
  await expect(label(page)).toHaveValue(role.label);

  // Somebody else changes the role while the form is open.
  const opened = await getRole(seededAdministrator.api, role.id);
  await updateRole(
    seededAdministrator.api,
    role.id,
    { description: `${role.description}, changed elsewhere` },
    opened.etag,
  );

  await label(page).fill(`${role.label} mine`);
  const refused = await changeSentBy(page, role.id, () => save(page).click());

  expect(refused).toEqual({ ifMatch: '"0"', status: 409 });
  const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this role' });
  await expect(conflict).toBeVisible();
  expect((await savedRole(seededAdministrator, role.id)).label).toBe(role.label);

  await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();

  // The other person's change is there, and what was typed here is still to be saved.
  await expect(conflict).toBeHidden();
  await expect(description(page)).toHaveValue(`${role.description}, changed elsewhere`);
  await expect(label(page)).toHaveValue(`${role.label} mine`);
  const again = await changeSentBy(page, role.id, () => save(page).click());

  expect(again).toEqual({ ifMatch: '"1"', status: 200 });
  expect(await savedRole(seededAdministrator, role.id)).toMatchObject({
    label: `${role.label} mine`,
    description: `${role.description}, changed elsewhere`,
  });
});

test('a label another role has is refused at its field, before anything is sent', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const role = await newRole(seededAdministrator, 'Unique role');
  const other = await newRole(seededAdministrator, 'Other role');
  await browseAs(seededAdministrator);
  // The form is read by its own call: the list of all roles, which names the others, may come later.
  const everyRoleRead = page.waitForResponse(
    (answer) =>
      answer.request().method() === 'GET' &&
      new URL(answer.url()).pathname === '/api/v1/roles' &&
      answer.ok(),
  );
  await page.goto(`${ROLES}?edit=${role.id}`);
  await expect(label(page)).toHaveValue(role.label);
  await everyRoleRead;

  const sent: string[] = [];
  page.on('request', (request) => {
    if (isWrite('PATCH', `/api/v1/roles/${role.id}`)(request)) sent.push(request.url());
  });

  await label(page).fill(other.label);
  await save(page).click();

  await expect(sheet(page).getByText('Another role has this label').first()).toBeVisible();
  // The form knows the other roles: the backend, which would refuse it too, is not asked.
  expect(sent).toEqual([]);
  expect((await savedRole(seededAdministrator, role.id)).label).toBe(role.label);
});

test('someone who is not the superadmin sees the roles read-only, whatever they hold', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const role = await newRole(seededAdministrator, 'Looked at role');
  const rolesAdmin = await seedRole(seededAdministrator, {
    namePrefix: 'test_roles_admin',
    label: 'Roles admin of a test',
    permissions: [P.roles.create, P.roles.update, P.roles.delete],
  });
  const viewer = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_rolesadmin',
    firstName: 'Rhea',
    lastName: 'Reader',
    role: rolesAdmin,
  });
  await browseAs(viewer.session);
  // The page asks the backend for nothing this viewer may not have.
  const refusedToThePage = refusalsTo(page);

  const row = await findInList(page, role.label);

  await expect(page.getByRole('note')).toContainText(
    'Only the highest-level administrators create, change and delete roles.',
  );
  await expect(page.getByRole('button', { name: 'New role' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Edit ${role.label}` })).toHaveCount(0);
  await page.getByRole('button', { name: `More actions for ${role.label}` }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['View role', 'Copy name']);
  await page.keyboard.press('Escape');

  // The role opens with everything shown and nothing to change or save.
  await row.click();
  await expect(sheet(page).getByRole('heading', { name: role.label })).toBeVisible();
  await expect(label(page)).toHaveAttribute('readonly', '');
  const viewBanks = sheet(page).getByRole('checkbox', { name: 'View Banks' });
  await expect(viewBanks).toBeChecked();
  await expect(viewBanks).toBeDisabled();
  await expect(save(page)).toHaveCount(0);
  expect(refusedToThePage).toEqual([]);
});

test('an auctioneer, who may only read roles, gets the list and a role to look at', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const role = await newRole(seededAdministrator, 'Read role');
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const refusedToThePage = refusalsTo(page);

  const row = await findInList(page, role.label);

  await expect(page.getByRole('button', { name: 'New role' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Edit ${role.label}` })).toHaveCount(0);
  await page.getByRole('button', { name: `More actions for ${role.label}` }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['View role', 'Copy name']);
  await page.keyboard.press('Escape');

  await row.click();
  await expect(sheet(page).getByRole('heading', { name: role.label })).toBeVisible();
  await expect(sheet(page).getByRole('checkbox', { name: 'View Banks' })).toBeDisabled();
  await expect(save(page)).toHaveCount(0);
  expect(refusedToThePage).toEqual([]);
});
