/**
 * Permissions, on the real backend: the list shows what each permission brings along, only the
 * label and the description of one can be changed, and there is no create and no delete.
 *
 * The permissions are the platform's, shared by every run. A test that changes one takes a
 * permission no other test looks at, and puts back what it was called.
 */
import { listPermissions, updatePermission, type Permission } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { isWrite, refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const PERMISSIONS = `${ROUTES.admin}/permissions`;

/** What a test changes and puts back: as the backend's own seed calls it. */
const SCHEDULER_HISTORY = {
  name: 'operations.scheduler.history.read',
  label: 'View Scheduler History',
  description: 'View job executions and triggers history',
};
const MONITORING = {
  name: 'operations.monitoring.read',
  label: 'View Monitoring',
  description: "View the application's health details, metrics, info and log levels (the actuator)",
};

const label = (page: Page) => page.getByLabel(/^Label/);
const name = (page: Page) => page.getByLabel(/^Name/);
const description = (page: Page) => page.getByLabel(/^Description/);
const sheet = (page: Page) => page.getByRole('dialog');
const save = (page: Page) => page.getByRole('button', { name: 'Save changes' });

async function savedPermission(administrator: ApiSession, permission: string): Promise<Permission> {
  const known = await listPermissions(administrator.api);
  const found = known.find((candidate) => candidate.name === permission);
  if (!found) throw new Error(`The backend has no permission "${permission}".`);
  return found;
}

/** Calls the permission what the backend's seed calls it, whatever a run before left. */
async function putBack(
  administrator: ApiSession,
  original: { name: string; label: string; description: string },
): Promise<void> {
  const { id } = await savedPermission(administrator, original.name);
  await updatePermission(administrator.api, id, {
    label: original.label,
    description: original.description,
  });
}

/** The list with only this permission in it: its name is searched for. */
async function findInList(page: Page, permission: string): Promise<Locator> {
  await page.goto(PERMISSIONS);
  await page.getByLabel('Search permissions').fill(permission);
  const row = page.getByRole('row').filter({ hasText: permission });
  await expect(row).toHaveCount(1);
  return row;
}

/** The change the page sends when `act` is done, and the backend's answer to it. */
async function changeSentBy(page: Page, id: string, act: () => Promise<void>) {
  const sent = page.waitForRequest(isWrite('PATCH', `/api/v1/permissions/${id}`));
  await act();
  const request = await sent;
  const answer = await request.response();
  return { ifMatch: request.headers()['if-match'], status: answer?.status() };
}

test('a permission shows what it brings along; its label and description are changed, its name is not', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await putBack(seededAdministrator, SCHEDULER_HISTORY);
  const before = await savedPermission(seededAdministrator, SCHEDULER_HISTORY.name);
  await browseAs(seededAdministrator);

  try {
    const row = await findInList(page, SCHEDULER_HISTORY.name);

    // Nothing on the screen makes or deletes a permission.
    await expect(page.getByRole('button', { name: /add permission|new permission/i })).toHaveCount(
      0,
    );
    await expect(row).toContainText('Includes: View Scheduler Jobs, View Scheduler Triggers');
    await page.getByRole('button', { name: `More actions for ${SCHEDULER_HISTORY.label}` }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Edit', 'Copy name']);
    await page.keyboard.press('Escape');

    await row.getByRole('button', { name: SCHEDULER_HISTORY.label, exact: true }).click();
    await expect(
      sheet(page).getByRole('heading', { name: `Edit ${SCHEDULER_HISTORY.label}` }),
    ).toBeVisible();
    await expect(name(page)).toHaveValue(SCHEDULER_HISTORY.name);
    await expect(name(page)).toHaveAttribute('readonly', '');
    // The cursor is where the work is, not in the name nobody can change.
    await expect(label(page)).toBeFocused();
    await expect(
      sheet(page).getByRole('heading', { name: 'Includes 2 other permissions' }),
    ).toBeVisible();
    await expect(sheet(page)).toContainText('operations.scheduler.jobs.read');
    await expect(save(page)).toBeDisabled();

    // A permission has no version, so a change carries none.
    const newDescription = `${SCHEDULER_HISTORY.description} (changed by a journey)`;
    await description(page).fill(newDescription);
    const first = await changeSentBy(page, before.id, () => save(page).click());
    expect(first).toEqual({ ifMatch: undefined, status: 200 });
    await expect(sheet(page)).toBeHidden();
    await expect(row).toContainText(newDescription);
    expect(await savedPermission(seededAdministrator, SCHEDULER_HISTORY.name)).toEqual({
      ...before,
      description: newDescription,
    });

    const newLabel = `${SCHEDULER_HISTORY.label} (journey)`;
    await row.getByRole('button', { name: SCHEDULER_HISTORY.label, exact: true }).click();
    await label(page).fill(newLabel);
    const second = await changeSentBy(page, before.id, () => save(page).click());
    expect(second).toEqual({ ifMatch: undefined, status: 200 });
    await expect(row.getByRole('button', { name: newLabel, exact: true })).toBeVisible();

    // The name and what the permission brings along are as they were.
    const after = await savedPermission(seededAdministrator, SCHEDULER_HISTORY.name);
    expect(after).toEqual({ ...before, label: newLabel, description: newDescription });
  } finally {
    await putBack(seededAdministrator, SCHEDULER_HISTORY);
  }
});

test('a label the backend would refuse is refused at its field, and nothing is sent', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const changes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH') changes.push(request.url());
  });
  const row = await findInList(page, P.banks.read);
  await row.getByRole('button', { name: 'View Banks', exact: true }).click();

  await label(page).fill('x');
  await save(page).click();
  await expect(sheet(page)).toContainText('Label needs at least 3 characters');

  await label(page).fill('View banks!');
  await save(page).click();
  await expect(sheet(page)).toContainText('Use letters, numbers, spaces and');

  await description(page).fill('');
  await save(page).click();
  await expect(sheet(page)).toContainText('Description is required');
  expect(changes).toEqual([]);

  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(label(page)).toHaveValue('View Banks');
  await expect(save(page)).toBeDisabled();
});

test('the permission of the system, which the backend lets nobody change, is offered to look at and not to edit', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const row = await findInList(page, 'platform.system');

  // The administrator edits every other permission; this one has no edit, in the row or its menu.
  await expect(row.getByRole('button', { name: /^Edit / })).toHaveCount(0);
  await row.getByRole('button', { name: /^More actions for / }).click();
  await expect(page.getByRole('menuitem', { name: /Edit/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: /View/ }).click();

  await expect(name(page)).toHaveValue('platform.system');
  await expect(sheet(page)).toContainText('nobody can change how it is called or described');
  await expect(save(page)).toHaveCount(0);
});

test('an auctioneer, who may only read permissions, gets the list and a permission to look at', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const refusedToThePage = refusalsTo(page);

  const row = await findInList(page, P.banks.create);

  // An auctioneer may read roles too, so the roles of a permission are shown.
  await expect(page.getByRole('columnheader', { name: 'Used by roles' })).toBeVisible();
  await expect(row).toContainText('Includes: View Banks');
  await expect(page.getByRole('button', { name: 'Edit Create Banks' })).toHaveCount(0);
  await page.getByRole('button', { name: 'More actions for Create Banks' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['View details', 'Copy name']);
  await page.keyboard.press('Escape');

  await row.getByRole('button', { name: 'Create Banks', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Create Banks' })).toBeVisible();
  await expect(name(page)).toHaveValue(P.banks.create);
  await expect(label(page)).toHaveAttribute('readonly', '');
  await expect(description(page)).toHaveAttribute('readonly', '');
  await expect(
    sheet(page).getByRole('heading', { name: 'Includes 1 other permission' }),
  ).toBeVisible();
  await expect(save(page)).toHaveCount(0);
  expect(refusedToThePage).toEqual([]);
});

test('someone who may change permissions and not read roles changes one, and is not shown roles', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const permissionsEditor = await seedRole(seededAdministrator, {
    namePrefix: 'test_permissions_editor',
    label: 'Permissions editor of a test',
    permissions: [P.permissions.update],
  });
  const editor = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_permeditor',
    firstName: 'Padma',
    lastName: 'Editor',
    role: permissionsEditor,
  });
  await putBack(seededAdministrator, MONITORING);
  const before = await savedPermission(seededAdministrator, MONITORING.name);
  await browseAs(editor.session);
  const refusedToThePage = refusalsTo(page);

  try {
    const row = await findInList(page, MONITORING.name);

    await expect(page.getByRole('columnheader', { name: 'Used by roles' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /Not in any role/ })).toHaveCount(0);

    await page.getByRole('button', { name: `Edit ${MONITORING.label}` }).click();
    await expect(
      sheet(page).getByRole('heading', { name: /Included in|Not in any role/ }),
    ).toHaveCount(0);
    const newDescription = `${MONITORING.description}, changed by a journey`;
    await description(page).fill(newDescription);
    const change = await changeSentBy(page, before.id, () => save(page).click());

    expect(change.status).toBe(200);
    await expect(row).toContainText(newDescription);
    const after = await savedPermission(seededAdministrator, MONITORING.name);
    expect(after.description).toBe(newDescription);
    expect(refusedToThePage).toEqual([]);
  } finally {
    await putBack(seededAdministrator, MONITORING);
  }
});
