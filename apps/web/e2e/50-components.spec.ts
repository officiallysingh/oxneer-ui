/**
 * Components, on the real backend: a component with a simple field, a group and a list is built
 * in the backend's property model, read back, changed with the version the form holds, and
 * deleted; a save on a version that is no longer the latest opens the conflict dialog; who may
 * only read gets the list and the view and nothing to change.
 *
 * A test works on components of its own, each with a name and a description no other has (the
 * backend keeps both unique), and deletes them when it ends.
 */
import {
  createComponent,
  deleteComponent,
  getComponent,
  isApiProblem,
  listComponents,
  nameOf,
  updateComponent,
  type Component,
  type ComponentCreation,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { isWrite, refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const COMPONENTS = `${ROUTES.admin}/metadata/components`;
const COMPONENTS_API = '/api/v1/meta-data/components';

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** A component with one text field, made through the API for a test that does not build one. */
const smallComponent = (name: string): ComponentCreation => ({
  name,
  description: `Made by a test: ${name}`,
  tags: ['lane50'],
  properties: [{ name: 'brand', label: 'Brand', dataType: 'STRING' }],
});

async function savedComponent(
  administrator: ApiSession,
  name: string,
): Promise<Component | undefined> {
  const found = await listComponents(administrator.api, { phrases: [name] });
  return found.content.find((component) => component.name === name);
}

/** Deletes the components a test made. One the test deleted itself is gone already. */
/** Makes a component through the API and answers its id. */
async function madeComponent(administrator: ApiSession, name: string): Promise<string> {
  const { id } = await createComponent(administrator.api, smallComponent(name));
  if (!id) throw new Error('The backend created a component without an id.');
  return id;
}

async function removeComponents(administrator: ApiSession, names: string[]): Promise<void> {
  for (const name of names) {
    const component = await savedComponent(administrator, name);
    if (!component) continue;
    await deleteComponent(administrator.api, component.id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

/** Every write the page sends to the components, as "METHOD path". */
function writesOf(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && path.startsWith(COMPONENTS_API)) {
      writes.push(`${request.method()} ${path}`);
    }
  });
  return writes;
}

/**
 * What each change the page sends carries. The requests go on to the backend as they are: the
 * route is only how a body can be read, which a request the page made with `fetch` does not show.
 */
async function changesSentBy(page: Page): Promise<Record<string, unknown>[]> {
  const bodies: Record<string, unknown>[] = [];
  await page.route(`**${COMPONENTS_API}/*`, async (route) => {
    if (route.request().method() === 'PATCH') {
      bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    }
    await route.continue();
  });
  return bodies;
}

/** The input of the editor at a place of the definition, as `properties.0.label`. */
const at = (page: Page, place: string) => page.locator(`#field-${place.replace(/\./g, '-')}`);

async function choose(page: Page, place: string, option: string) {
  await at(page, place).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function searchFor(page: Page, name: string) {
  await page.getByLabel('Search components').fill(name);
  const found = page.getByText(name, { exact: true }).filter({ visible: true }).first();
  await expect(found).toBeVisible();
  return found;
}

test('a component with a simple field, a group and a list is created, read back in the backend’s model, changed with its version, and deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane phone');
  const writes = writesOf(page);
  const changes = await changesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${COMPONENTS}/new`);

    // Nothing filled in: the form says what is missing and sends nothing.
    await page.getByRole('button', { name: 'Create component' }).click();
    const summary = page.getByRole('alert').filter({ hasText: 'to create this component' });
    await expect(summary).toContainText('Enter a name');
    await expect(summary).toContainText('Add at least one field');

    await page.locator('#component-name').fill(name);
    await page.getByLabel('Description').fill(`What a phone is: ${name}`);
    const tags = page.locator('#component-tags input');
    await tags.fill('phone');
    await tags.press('Enter');

    // A simple field with a rule. Its name is written from its label.
    await page.getByRole('button', { name: 'Add field', exact: true }).click();
    await at(page, 'properties.0.label').fill('Brand');
    await at(page, 'properties.0.label').blur();
    await expect(at(page, 'properties.0.name')).toHaveValue('brand');
    await page.getByRole('button', { name: 'Add rule' }).click();
    await page.getByRole('menuitem', { name: 'Required, not only spaces' }).click();

    // A group comes with a first field of its own, which is refused while it is not filled in.
    await page.getByRole('button', { name: 'Add field', exact: true }).click();
    await at(page, 'properties.1.label').fill('Display');
    await choose(page, 'properties.1.dataType', 'Group of Properties');
    await page.getByRole('button', { name: 'Create component' }).click();
    await expect(summary).toContainText('Display › Field 1 — Enter a label');
    expect(writes).toEqual([]);
    await at(page, 'properties.1.properties.0.label').fill('Size');

    // A list of texts.
    await page.getByRole('button', { name: 'Add field', exact: true }).click();
    await at(page, 'properties.2.label').fill('Colours');
    await choose(page, 'properties.2.dataType', 'List of Values');

    await page.getByRole('button', { name: 'Create component' }).click();
    await expect(page.getByText(`${name} created`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${COMPONENTS}$`));
    expect(writes).toEqual([`POST ${COMPONENTS_API}`]);

    // Read back from the backend, in its model.
    const created = await savedComponent(seededAdministrator, name);
    if (!created) throw new Error('The backend does not know the component the form created.');
    expect(created.tags).toEqual(['phone']);
    const [brand, display, colours] = created.properties;
    if (!brand || !display || !colours) throw new Error('The component has not its three fields.');
    expect(created.properties.map((property) => property.name)).toEqual([
      'brand',
      'display',
      'colours',
    ]);
    expect(nameOf(brand.dataType)).toBe('STRING');
    expect(brand.validators?.map((rule) => nameOf(rule.type))).toEqual(['NOT_BLANK']);
    expect(nameOf(display.dataType)).toBe('GROUP');
    expect(display.properties?.map((property) => property.name)).toEqual(['size']);
    expect(nameOf(colours.dataType)).toBe('LIST');
    expect(colours.items && nameOf(colours.items.dataType)).toBe('STRING');

    // The list shows it, and its view shows the fields.
    await (await searchFor(page, name)).click();
    const view = page.getByRole('dialog', { name });
    await expect(view.getByRole('region', { name: 'Fields' })).toContainText('Display');
    await expect(view.getByRole('region', { name: 'Fields' })).toContainText('List of Text');
    await view.getByRole('link', { name: 'Edit' }).click();

    // A change is sent with the version the form holds, and only what was changed.
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();
    await page.getByRole('button', { name: /^Brand/ }).click();
    await at(page, 'properties.0.label').fill('Maker');
    const change = page.waitForRequest(isWrite('PATCH', `${COMPONENTS_API}/${created.id}`));
    await page.getByRole('button', { name: 'Save changes' }).click();
    const sent = await change;
    expect(sent.headers()['if-match']).toBe('"0"');
    expect(changes.map((body) => Object.keys(body))).toEqual([['properties']]);
    await expect(page.getByText('Component saved')).toBeVisible();

    // The tags are taken away: the backend takes that only with another field (BF-50-09).
    await page.locator('#component-tags [aria-label="Remove phone"]').click();
    const untag = page.waitForRequest(isWrite('PATCH', `${COMPONENTS_API}/${created.id}`));
    await page.getByRole('button', { name: 'Save changes' }).click();
    expect((await untag).headers()['if-match']).toBe('"1"');
    expect(changes[1]).toEqual({ tags: [], name });
    await expect(page.getByText('No unsaved changes')).toBeVisible();

    const changed = await getComponent(seededAdministrator.api, created.id);
    expect(changed.etag).toBe('"2"');
    expect(changed.data.tags).toEqual([]);
    expect(changed.data.name).toBe(name);
    expect(changed.data.properties[0]).toMatchObject({ name: 'brand', label: 'Maker' });
    expect(changed.data.properties.map((property) => property.name)).toEqual([
      'brand',
      'display',
      'colours',
    ]);

    // Deleted from the list, after the dialog said what stays.
    await page.goto(COMPONENTS);
    await searchFor(page, name);
    await page
      .getByRole('button', { name: `Delete ${name}` })
      .filter({ visible: true })
      .click();
    const confirm = page.getByRole('alertdialog', { name: `Delete ${name}?` });
    await expect(confirm).toContainText('keep their copy');
    await confirm.getByRole('button', { name: 'Delete component' }).click();
    await expect(page.getByText(`${name} deleted`)).toBeVisible();
    expect(await savedComponent(seededAdministrator, name)).toBeUndefined();
  } finally {
    await removeComponents(seededAdministrator, [name]);
  }
});

test('a save on a version that is no longer the latest opens the conflict dialog, and a name or a description another component has is named at its field', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane stale');
  const other = uniqueName('Lane other');
  const id = await madeComponent(seededAdministrator, name);
  await madeComponent(seededAdministrator, other);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${COMPONENTS}/${id}/edit`);
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();

    // The backend names no field for a name or a description that is taken (BF-50-09): the form does.
    await page.locator('#component-name').fill(other.toUpperCase());
    await page.getByRole('button', { name: 'Save changes' }).click();
    // Said at the field and in the summary above the form.
    await expect(page.getByText('Another component has this name')).toHaveCount(2);
    await page.locator('#component-name').fill(name);
    await page.getByLabel('Description').fill(`Made by a test: ${other}`);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(/Another component has this description/)).toHaveCount(2);

    // Someone else changes the component while the form is open.
    const held = await getComponent(seededAdministrator.api, id);
    await updateComponent(seededAdministrator.api, id, { tags: ['changed'], name }, held.etag);

    await page.getByLabel('Description').fill(`Typed here: ${name}`);
    await page.getByRole('button', { name: 'Save changes' }).click();
    const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this component' });
    await expect(conflict).toBeVisible();
    await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();
    await expect(conflict).toBeHidden();
    await expect(page.getByLabel('Description')).toHaveValue(`Typed here: ${name}`);

    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Component saved')).toBeVisible();
    const saved = await getComponent(seededAdministrator.api, id);
    expect(saved.data.description).toBe(`Typed here: ${name}`);
    expect(saved.data.tags).toEqual(['changed']);
  } finally {
    await removeComponents(seededAdministrator, [name, other]);
  }
});

test('who may only read components gets the list and the view, and nothing to change', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane read');
  const id = await madeComponent(seededAdministrator, name);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_components_reader',
    label: 'Components reader of a test',
    permissions: [P.components.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_compreader',
    firstName: 'Cora',
    lastName: 'Reader',
    role,
  });
  const refused = refusalsTo(page);
  const writes = writesOf(page);
  await browseAs(reader.session);

  try {
    await page.goto(COMPONENTS);
    const row = await searchFor(page, name);
    await expect(page.getByRole('link', { name: 'New component' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: `Edit ${name}` })).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Delete ${name}` })).toHaveCount(0);

    await row.click();
    const view = page.getByRole('dialog', { name });
    await expect(view.getByRole('region', { name: 'Fields' })).toContainText('Brand');
    await expect(view.getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await expect(view.getByRole('button', { name: 'Delete' })).toHaveCount(0);

    // The pages that only change something say that this person has no access to them.
    for (const path of [`${COMPONENTS}/new`, `${COMPONENTS}/${id}/edit`]) {
      await page.goto(path);
      await expect(page.getByText('You don’t have access to this page')).toBeVisible();
    }
    expect(refused).toEqual([]);
    expect(writes).toEqual([]);
  } finally {
    await removeComponents(seededAdministrator, [name]);
  }
});

test('an auctioneer, who holds nothing of components, gets no access', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const refused = refusalsTo(page);
  await browseAs(auctioneer.session);

  await page.goto(COMPONENTS);

  await expect(page.getByText(/You don’t have access to/)).toBeVisible();
  await expect(page.getByLabel('Search components')).toHaveCount(0);
  expect(refused).toEqual([]);
});
