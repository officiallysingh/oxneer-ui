/**
 * Listing catalogues and custom forms, on the real backend: the two lists are one set of
 * screens, each asking for its kind by the backend's name (`CATALOGUE`, `FORM`); a row opens the
 * fields of the type's latest revision; a type is deleted from its list; who may only read gets
 * the lists and the view and nothing to change.
 *
 * A test works on types of its own, each with a name and a description no other has (the
 * backend keeps both unique), and deletes them when it ends.
 */
import {
  createManagedType,
  deleteManagedType,
  isApiProblem,
  listManagedTypes,
  type ManagedType,
  type ManagedTypeCreation,
  type ManagedTypeKind,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const CATALOGUES = `${ROUTES.admin}/metadata/listing-catalogs`;
const FORMS = `${ROUTES.admin}/metadata/custom-forms`;
const TYPES_API = '/api/v1/meta-data/managed-types';

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** A type with a simple field, a group and a list, made through the API. */
const typeOf = (kind: ManagedTypeKind, name: string): ManagedTypeCreation => ({
  name,
  description: `Made by a test: ${name}`,
  type: kind,
  tags: ['lane50'],
  properties: [
    { name: 'brand', label: 'Brand', dataType: 'STRING', validators: [{ type: 'NOT_BLANK' }] },
    {
      name: 'display',
      label: 'Display',
      dataType: 'GROUP',
      properties: [{ name: 'size', label: 'Size', dataType: 'BIG_DECIMAL' }],
    },
    { name: 'colours', label: 'Colours', dataType: 'LIST', items: { dataType: 'STRING' } },
  ],
});

async function madeType(administrator: ApiSession, kind: ManagedTypeKind, name: string) {
  const { id } = await createManagedType(administrator.api, typeOf(kind, name));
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

/** Deletes the types a test made. One the test deleted itself is gone already. */
async function removeTypes(administrator: ApiSession, ids: string[]): Promise<void> {
  for (const id of ids) {
    await deleteManagedType(administrator.api, id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

/** The kinds the page asks the list for, as the backend's parameter `type`. */
function kindsAskedBy(page: Page): (string | null)[] {
  const kinds: (string | null)[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === TYPES_API) {
      kinds.push(url.searchParams.get('type'));
    }
  });
  return kinds;
}

/** Every write the page sends to the managed types, as "METHOD path". */
function writesOf(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && path.startsWith(TYPES_API)) {
      writes.push(`${request.method()} ${path}`);
    }
  });
  return writes;
}

const rowOf = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).filter({ visible: true }).first();

const noneFound = (page: Page, what: 'catalogue' | 'form') =>
  page.getByText(`No ${what} matches`, { exact: false }).filter({ visible: true }).first();

test('catalogues and forms are listed each under its own entry by the backend’s kind, a row opens the fields, and a type is deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const catalogue = uniqueName('Lane catalogue');
  const form = uniqueName('Lane form');
  const kinds = kindsAskedBy(page);
  const writes = writesOf(page);
  const made: string[] = [];

  try {
    const catalogueId = await madeType(seededAdministrator, 'CATALOGUE', catalogue);
    made.push(catalogueId);
    const formId = await madeType(seededAdministrator, 'FORM', form);
    made.push(formId);
    await browseAs(seededAdministrator);
    // The forms: the list asks for FORM, finds the form and not the catalogue.
    await page.goto(FORMS);
    await expect(page.getByRole('heading', { level: 1, name: 'Custom forms' })).toBeVisible();
    await page.getByLabel('Search forms').fill(form);
    await expect(rowOf(page, form)).toBeVisible();
    await page.getByLabel('Search forms').fill(catalogue);
    await expect(noneFound(page, 'form')).toBeVisible();
    expect(new Set(kinds)).toEqual(new Set(['FORM']));

    // The catalogues, from the menu's other entry.
    kinds.length = 0;
    await page.goto(CATALOGUES);
    await expect(page.getByRole('heading', { level: 1, name: 'Listing catalogues' })).toBeVisible();
    await page.getByLabel('Search catalogues').fill(form);
    await expect(noneFound(page, 'catalogue')).toBeVisible();
    await page.getByLabel('Search catalogues').fill(catalogue);
    await expect(rowOf(page, catalogue)).toBeVisible();
    expect(new Set(kinds)).toEqual(new Set(['CATALOGUE']));
    await expect(
      page.getByRole('link', { name: 'New catalogue' }).filter({ visible: true }),
    ).toHaveAttribute('href', `${CATALOGUES}/new`);
    await expect(
      page.getByRole('link', { name: `Edit ${catalogue}` }).filter({ visible: true }),
    ).toHaveAttribute('href', `${CATALOGUES}/${catalogueId}/edit`);

    // A row opens the type: its latest revision and the fields of it, read by its id.
    await rowOf(page, catalogue).click();
    const view = page.getByRole('dialog', { name: catalogue });
    await expect(view).toContainText(
      'Revision 1 is the latest. A listing keeps the revision it was saved with.',
    );
    const fields = view.getByRole('region', { name: 'Fields' });
    await expect(fields).toContainText('Brand');
    await expect(fields).toContainText('Group of Properties');
    await expect(fields).toContainText('List of Text');
    expect(writes).toEqual([]);

    // Deleted from its view, after the dialog said what a delete does to a type that is used.
    await view.getByRole('button', { name: 'Delete' }).click();
    const confirm = page.getByRole('alertdialog', { name: `Delete ${catalogue}?` });
    await expect(confirm).toContainText('A catalogue that a listing was saved with is not removed');
    await confirm.getByRole('button', { name: 'Delete catalogue' }).click();
    await expect(page.getByText(`${catalogue} deleted`)).toBeVisible();
    await expect(view).toBeHidden();
    expect(writes).toEqual([`DELETE ${TYPES_API}/${catalogueId}`]);
    expect(await savedType(seededAdministrator, catalogue)).toBeUndefined();
    expect(await savedType(seededAdministrator, form)).toMatchObject({ type: 'FORM' });
  } finally {
    await removeTypes(seededAdministrator, made);
  }
});

test('an auctioneer, who may only read the types, gets both lists and the view, and nothing to change', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const form = uniqueName('Lane read form');
  const formId = await madeType(seededAdministrator, 'FORM', form);
  const auctioneer = await seed.auctioneer();
  const refused = refusalsTo(page);
  const writes = writesOf(page);
  await browseAs(auctioneer.session);

  try {
    await page.goto(CATALOGUES);
    await expect(page.getByRole('heading', { level: 1, name: 'Listing catalogues' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'New catalogue' })).toHaveCount(0);

    await page.goto(FORMS);
    await page.getByLabel('Search forms').fill(form);
    await expect(rowOf(page, form)).toBeVisible();
    await expect(page.getByRole('link', { name: 'New form' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: `Edit ${form}` })).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Delete ${form}` })).toHaveCount(0);

    await rowOf(page, form).click();
    const view = page.getByRole('dialog', { name: form });
    await expect(view).toContainText('An auction step keeps the revision it was saved with.');
    await expect(view.getByRole('region', { name: 'Fields' })).toContainText('Colours');
    await expect(view.getByRole('link', { name: 'Edit' })).toHaveCount(0);
    await expect(view.getByRole('button', { name: 'Delete' })).toHaveCount(0);

    expect(refused).toEqual([]);
    expect(writes).toEqual([]);
  } finally {
    await removeTypes(seededAdministrator, [formId]);
  }
});
