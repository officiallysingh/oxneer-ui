/**
 * The forms of a managed type, on the real backend: a form with a group and a list is built and
 * read back, a component's fields copied into it; its details are changed with the version the page holds, and only what was changed
 * is sent; its fields are saved by the call of their own, in the latest revision while nothing
 * was saved with it and as the next revision once a listing was; the revisions are listed; a
 * duplicate begins a new type from the fields of another; a save on a version that is no longer
 * the latest opens the conflict dialog; who may only read gets no form.
 *
 * A test works on types of its own, each with a name and a description no other has, and deletes
 * them when it ends. The catalogue a listing was saved with cannot be removed by anyone
 * (BF-50-10): it stays in the database marked deleted, in no list.
 */
import {
  createComponent,
  createManagedType,
  deleteComponent,
  deleteManagedType,
  getManagedType,
  isApiProblem,
  listManagedTypeRevisions,
  listManagedTypes,
  nameOf,
  updateManagedType,
  type ManagedType,
  type ManagedTypeKind,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { isWrite, refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const CATALOGUES = `${ROUTES.admin}/metadata/listing-catalogs`;
const FORMS = `${ROUTES.admin}/metadata/custom-forms`;
const TYPES_API = '/api/v1/meta-data/managed-types';

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** A type with one text field, made through the API for a test that does not build one. */
async function madeType(administrator: ApiSession, kind: ManagedTypeKind, name: string) {
  const { id } = await createManagedType(administrator.api, {
    name,
    description: `Made by a test: ${name}`,
    type: kind,
    properties: [{ name: 'brand', label: 'Brand', dataType: 'STRING' }],
  });
  if (!id) throw new Error('The backend created a managed type without an id.');
  return id;
}

async function savedType(
  administrator: ApiSession,
  name: string,
): Promise<ManagedType | undefined> {
  const found = await listManagedTypes(administrator.api, { phrases: [name] });
  return found.content.find((type) => type.name === name);
}

/** Deletes the types a test made, by name: one the form created has no id the test knows. */
async function removeTypes(administrator: ApiSession, names: string[]): Promise<void> {
  for (const name of names) {
    const type = await savedType(administrator, name);
    if (!type) continue;
    await deleteManagedType(administrator.api, type.id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

interface SentChange {
  method: string;
  path: string;
  ifMatch: string | undefined;
  body: Record<string, unknown>;
}

/**
 * Every write the page sends to the managed types. The requests go on to the backend as they
 * are: the route is only how a body can be read, which a request made with `fetch` does not show.
 */
async function writesSentBy(page: Page): Promise<SentChange[]> {
  const writes: SentChange[] = [];
  await page.route(`**${TYPES_API}**`, async (route) => {
    const request = route.request();
    if (request.method() !== 'GET') {
      writes.push({
        method: request.method(),
        path: new URL(request.url()).pathname,
        ifMatch: request.headers()['if-match'],
        body: (request.postDataJSON() ?? {}) as Record<string, unknown>,
      });
    }
    await route.continue();
  });
  return writes;
}

/** The input of the editor at a place of the definition, as `properties.0.label`. */
const at = (page: Page, place: string) => page.locator(`#field-${place.replace(/\./g, '-')}`);

async function choose(page: Page, place: string, option: string) {
  await at(page, place).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

async function addField(page: Page, index: number, label: string) {
  await page.getByRole('button', { name: 'Add field', exact: true }).click();
  await at(page, `properties.${index}.label`).fill(label);
  await at(page, `properties.${index}.label`).blur();
}

/** A listing of the test's own takes a revision of a catalogue, as the listing's form will. */
async function listingSavedWith(administrator: ApiSession, listingId: string, typeId: string) {
  const path = { id: listingId };
  const read = await administrator.api.GET('/api/v1/listings/{id}', { params: { path } });
  const version = read.response.headers.get('ETag');
  if (!version) throw new Error('The backend answered the listing without its version.');
  const saved = await administrator.api.PATCH('/api/v1/listings/{id}', {
    params: { path, header: { 'If-Match': version } },
    body: { properties: { typeId, revision: 1, values: { brand: 'Acme' } } },
  });
  if (saved.error) throw new Error('The listing could not take the catalogue’s revision.');
}

test('a form with a group, a list and the fields of a component is built and read back; its details and its fields are saved each by its own call with the type’s version; a duplicate begins from its fields', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane built');
  const renamed = `${name} two`;
  const copy = `${name} copy`;
  const part = uniqueName('Lane part');
  const component = await createComponent(seededAdministrator.api, {
    name: part,
    description: `A part made by a test: ${part}`,
    properties: [
      { name: 'company', label: 'Maker of the part', dataType: 'STRING' },
      { name: 'weight', label: 'Weight', dataType: 'BIG_DECIMAL' },
    ],
  });
  const writes = await writesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${FORMS}/new`);
    await expect(page.getByRole('heading', { level: 1, name: 'New form' })).toBeVisible();

    // Nothing filled in: the form says what is missing, the description too, and sends nothing.
    await page.getByRole('button', { name: 'Create form' }).click();
    const summary = page.getByRole('alert').filter({ hasText: 'to create this form' });
    await expect(summary).toContainText('Enter a name');
    await expect(summary).toContainText('Enter a description');
    await expect(summary).toContainText('Add at least one field');
    expect(writes).toEqual([]);

    await page.locator('#template-name').fill(name);
    await page.locator('#template-description').fill(`Who is bidding: ${name}`);
    const tags = page.locator('#template-tags input');
    await tags.fill('bidder');
    await tags.press('Enter');

    await addField(page, 0, 'Company');
    await expect(at(page, 'properties.0.name')).toHaveValue('company');
    await addField(page, 1, 'Address');
    await choose(page, 'properties.1.dataType', 'Group of Properties');
    await at(page, 'properties.1.properties.0.label').fill('City');
    await addField(page, 2, 'Licences');
    await choose(page, 'properties.2.dataType', 'List of Values');

    // The fields of a component are copied to the end; a name that is taken gets a number.
    await page.getByRole('button', { name: 'Insert a component' }).click();
    const choice = page.getByRole('dialog', { name: 'Insert a component' });
    await choice.getByLabel('Search components').fill(part);
    await choice.getByRole('button', { name: new RegExp(part) }).click();
    await choice.getByRole('button', { name: 'Insert 2 fields' }).click();
    await expect(choice).toBeHidden();
    await expect(page.getByRole('button', { name: /^Maker of the part/ })).toBeVisible();

    await page.getByRole('button', { name: 'Create form' }).click();
    await expect(page.getByText(`${name} created`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${FORMS}$`));
    expect(writes.map((write) => `${write.method} ${write.path}`)).toEqual([`POST ${TYPES_API}`]);
    expect(writes[0]?.body).toMatchObject({ type: 'FORM', tags: ['bidder'] });

    // Read back from the backend, in its model.
    const created = await savedType(seededAdministrator, name);
    if (!created) throw new Error('The backend does not know the form the page created.');
    expect(created).toMatchObject({ type: 'FORM', latestRevision: 1, tags: ['bidder'] });
    const read = await getManagedType(seededAdministrator.api, created.id);
    expect(read.data.properties.map((property) => property.name)).toEqual([
      'company',
      'address',
      'licences',
      'company_2',
      'weight',
    ]);
    const [company, address, licences] = read.data.properties;
    if (!company || !address || !licences) throw new Error('The form has not its three fields.');
    expect(nameOf(company.dataType)).toBe('STRING');
    expect(nameOf(address.dataType)).toBe('GROUP');
    expect(address.properties?.map((property) => property.name)).toEqual(['city']);
    expect(nameOf(licences.dataType)).toBe('LIST');
    expect(licences.items && nameOf(licences.items.dataType)).toBe('STRING');

    // The edit page: the details are saved on their own, with the version and only the name.
    writes.length = 0;
    await page.getByLabel('Search forms').fill(name);
    await page
      .getByRole('link', { name: `Edit ${name}` })
      .filter({ visible: true })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save details' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Save fields' })).toBeDisabled();
    await page.locator('#template-name').fill(renamed);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    expect(writes).toEqual([
      {
        method: 'PATCH',
        path: `${TYPES_API}/${created.id}`,
        ifMatch: '"0"',
        body: { name: renamed },
      },
    ]);

    // The fields, by the call of their own, with the version the details' save left: no reload
    // between the two. Nothing was saved with revision 1, so the change is made in it.
    await page.getByRole('button', { name: /^Company/ }).click();
    await at(page, 'properties.0.label').fill('Company name');
    await page.locator('#managed-type-note').fill('Company worded anew');
    await page.getByRole('button', { name: 'Save fields' }).click();
    await expect(page.getByText('Fields saved')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Saved in revision 1' })).toBeVisible();
    expect(writes[1]).toMatchObject({
      method: 'PUT',
      path: `${TYPES_API}/${created.id}/properties`,
      ifMatch: '"1"',
      body: { note: 'Company worded anew' },
    });
    expect(Object.keys(writes[1]?.body ?? {}).sort()).toEqual(['note', 'properties']);
    await expect(page.getByText(/Someone else changed/)).toHaveCount(0);

    // And the details again, with the version the fields' save left.
    await page.locator('#template-tags [aria-label="Remove bidder"]').click();
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('No unsaved changes to the details')).toBeVisible();
    expect(writes[2]).toMatchObject({ method: 'PATCH', body: { name: renamed, tags: [] } });
    expect(writes[2]?.ifMatch).toBe('"2"');

    const changed = await getManagedType(seededAdministrator.api, created.id);
    expect(changed.data).toMatchObject({ name: renamed, tags: [], latestRevision: 1 });
    expect(changed.data.properties[0]).toMatchObject({ name: 'company', label: 'Company name' });
    const revisions = page.getByRole('list', { name: 'Revisions' });
    await expect(revisions.getByRole('listitem')).toHaveCount(1);
    await expect(revisions).toContainText('Company worded anew');

    // A duplicate: the form that creates, begun from this type's fields under a name of its own.
    await page.goto(FORMS);
    await page.getByLabel('Search forms').fill(renamed);
    await page
      .getByRole('link', { name: `Duplicate ${renamed}` })
      .filter({ visible: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${FORMS}/new\\?from=${created.id}$`));
    await expect(page.locator('#template-name')).toHaveValue(`${renamed} copy`);
    await expect(page.getByRole('button', { name: /^Company name/ })).toBeVisible();

    // The name of another type, in other letters: the backend names no field (BF-50-09), the form does.
    await page.locator('#template-name').fill(renamed.toUpperCase());
    await page.getByRole('button', { name: 'Create form' }).click();
    await expect(page.getByText('Another catalogue or form has this name')).toHaveCount(2);

    await page.locator('#template-name').fill(copy);
    await page.getByRole('button', { name: 'Create form' }).click();
    await expect(page.getByText(`${copy} created`)).toBeVisible();
    const duplicate = await savedType(seededAdministrator, copy);
    if (!duplicate) throw new Error('The backend does not know the duplicate.');
    const duplicated = await getManagedType(seededAdministrator.api, duplicate.id);
    expect(duplicated.data.properties.map((property) => property.name)).toEqual([
      'company',
      'address',
      'licences',
      'company_2',
      'weight',
    ]);
  } finally {
    await removeTypes(seededAdministrator, [name, renamed, copy]);
    if (component.id) await deleteComponent(seededAdministrator.api, component.id);
  }
});

test('once a listing was saved with a catalogue’s revision, a field added makes the next revision, and the revisions are listed with their notes and what each changed', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const name = uniqueName('Lane revised');
  let listingId: string | undefined;

  try {
    const id = await madeType(seededAdministrator, 'CATALOGUE', name);
    const listing = await seed.listing('Lane revision lot');
    listingId = listing.id;
    await listingSavedWith(seededAdministrator, listing.id, id);
    await browseAs(seededAdministrator);
    await page.goto(`${CATALOGUES}/${id}/edit`);
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();
    await expect(
      page.getByText(/makes revision 2 once a listing was saved with revision 1/),
    ).toBeVisible();

    await addField(page, 1, 'Warranty');
    await page.locator('#managed-type-note').fill('Warranty added');
    const save = page.waitForResponse(isWriteAnswer('PUT', `${TYPES_API}/${id}/properties`));
    await page.getByRole('button', { name: 'Save fields' }).click();
    expect((await save).headers()['location']).toMatch(new RegExp(`${id}/revisions/2$`));
    await expect(
      page.getByRole('status').filter({
        hasText:
          'Saved as revision 2. Listings already using this catalogue keep the revision they were saved with.',
      }),
    ).toBeVisible();
    await expect(page.getByText(/Revision 2 is the latest/)).toBeVisible();

    // The revisions, the latest first, each with its note and what it changed.
    const revisions = page.getByRole('list', { name: 'Revisions' }).getByRole('listitem');
    await expect(revisions).toHaveCount(2);
    await expect(revisions.nth(0)).toContainText('Revision 2');
    await expect(revisions.nth(0)).toContainText('Latest');
    await expect(revisions.nth(0)).toContainText('Warranty added');
    await expect(revisions.nth(0)).toContainText('Added warranty');
    await expect(revisions.nth(1)).toContainText('Revision 1');

    // The backend has both, and the listing keeps the one it was saved with.
    const saved = await listManagedTypeRevisions(seededAdministrator.api, id);
    expect(saved.map((revision) => revision.revision)).toEqual([1, 2]);
    const kept = await seededAdministrator.api.GET('/api/v1/listings/{id}', {
      // The summary, which is the default, leaves the catalogue's values out.
      params: { path: { id: listing.id }, header: { 'x-expand': true } },
    });
    expect(kept.data?.properties).toMatchObject({ typeId: id, revision: 1 });

    // An earlier revision opens read-only, with the fields it had.
    await page.getByRole('button', { name: 'View the fields of revision 1' }).click();
    const earlier = page.getByRole('dialog', { name: `Revision 1 of ${name}` });
    await expect(earlier.getByRole('region', { name: 'Fields' })).toContainText('Brand');
    await expect(earlier.getByRole('region', { name: 'Fields' })).not.toContainText('Warranty');
  } finally {
    if (listingId) {
      await seededAdministrator.api.DELETE('/api/v1/listings/{id}', {
        params: { path: { id: listingId } },
      });
    }
    // A listing was saved with it: the backend only marks it deleted (BF-50-10).
    await removeTypes(seededAdministrator, [name]);
  }
});

/** Whether an answer is the answer to this write. */
function isWriteAnswer(method: string, path: string) {
  const matches = isWrite(method, path);
  return (answer: { request: () => Parameters<typeof matches>[0] }) => matches(answer.request());
}

test('a save on a version that is no longer the latest opens the conflict dialog, and what was typed is kept', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane stale type');

  try {
    const id = await madeType(seededAdministrator, 'FORM', name);
    await browseAs(seededAdministrator);
    await page.goto(`${FORMS}/${id}/edit`);
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();

    // Someone else changes the form while the page is open.
    const held = await getManagedType(seededAdministrator.api, id);
    await updateManagedType(seededAdministrator.api, id, { tags: ['changed'] }, held.etag);

    await page.getByRole('button', { name: /^Brand/ }).click();
    await at(page, 'properties.0.label').fill('Maker');
    await page.getByRole('button', { name: 'Save fields' }).click();
    const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this form' });
    await expect(conflict).toBeVisible();
    await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();
    await expect(conflict).toBeHidden();
    await expect(at(page, 'properties.0.label')).toHaveValue('Maker');

    await page.getByRole('button', { name: 'Save fields' }).click();
    await expect(page.getByText('Fields saved')).toBeVisible();
    const saved = await getManagedType(seededAdministrator.api, id);
    expect(saved.data.tags).toEqual(['changed']);
    expect(saved.data.properties[0]).toMatchObject({ name: 'brand', label: 'Maker' });
  } finally {
    await removeTypes(seededAdministrator, [name]);
  }
});

test('saving the details leaves a field that was opened open: the fields take the type’s new version, they do not begin anew', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const name = uniqueName('Lane kept open');

  try {
    const id = await madeType(seededAdministrator, 'FORM', name);
    await browseAs(seededAdministrator);
    await page.goto(`${FORMS}/${id}/edit`);
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();

    const brand = page.getByRole('button', { name: /^Brand/ });
    await brand.click();
    await expect(brand).toHaveAttribute('aria-expanded', 'true');

    await page.locator('#template-description').fill(`Described anew: ${name}`);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save details' })).toBeDisabled();

    await expect(brand).toHaveAttribute('aria-expanded', 'true');
    await expect(at(page, 'properties.0.label')).toHaveValue('Brand');
  } finally {
    await removeTypes(seededAdministrator, [name]);
  }
});

test('an auctioneer, who may only read the types, gets no access to the pages that create and change one', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const name = uniqueName('Lane closed type');
  const id = await madeType(seededAdministrator, 'FORM', name);
  const auctioneer = await seed.auctioneer();
  const refused = refusalsTo(page);
  const writes = await writesSentBy(page);
  await browseAs(auctioneer.session);

  try {
    // The list offers a reader no duplicate either: it is a new type.
    await page.goto(FORMS);
    await page.getByLabel('Search forms').fill(name);
    await expect(
      page.getByText(name, { exact: true }).filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: `Duplicate ${name}` })).toHaveCount(0);

    const closed = [
      `${FORMS}/new`,
      `${FORMS}/new?from=${id}`,
      `${FORMS}/${id}/edit`,
      `${CATALOGUES}/new`,
      `${CATALOGUES}/${id}/edit`,
    ];
    for (const path of closed) {
      await page.goto(path);
      await expect(page.getByText('You don’t have access to this page')).toBeVisible();
    }
    expect(refused).toEqual([]);
    expect(writes).toEqual([]);
  } finally {
    await removeTypes(seededAdministrator, [name]);
  }
});
