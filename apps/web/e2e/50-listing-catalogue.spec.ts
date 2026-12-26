/**
 * The catalogue values of a listing, on the real backend: a catalogue is chosen and its values
 * are saved by name for its latest revision, with the listing's version; what the backend
 * refuses is said at its field; the file of a FILE field goes to the listing's property
 * address; the listing keeps its revision until it is moved to a newer one; another catalogue
 * replaces the values, and a deleted one stays the listing's.
 *
 * A test works on a listing and catalogues of its own. The listing is deleted; a catalogue a
 * listing was saved with can only be marked deleted (BF-50-10), which the test does.
 */
import {
  createManagedType,
  deleteListing,
  deleteManagedType,
  getListing,
  getManagedType,
  saveListingCatalogueValues,
  saveManagedTypeProperties,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import type { ApiSession } from './support/session';

const LISTINGS = `${ROUTES.admin}/listings`;
const LISTINGS_API = '/api/v1/listings';
const ONE_DOT = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

type FieldToSend = Parameters<typeof createManagedType>[1]['properties'][number];

const BRAND: FieldToSend = {
  name: 'brand',
  label: 'Brand',
  dataType: 'STRING',
  validators: [{ type: 'NOT_BLANK', message: 'Enter the brand' }],
};
const YEAR: FieldToSend = { name: 'year', label: 'Year', dataType: 'INTEGER' };
const CERTIFICATE: FieldToSend = { name: 'certificate', label: 'Certificate', dataType: 'FILE' };
const COLOUR: FieldToSend = {
  name: 'colour',
  label: 'Colour',
  dataType: 'STRING',
  validators: [{ type: 'NOT_BLANK', message: 'Enter the colour' }],
};

/** A catalogue made through the API, in its first revision. */
async function madeCatalogue(administrator: ApiSession, name: string, properties: FieldToSend[]) {
  const { id } = await createManagedType(administrator.api, {
    name,
    description: `Made by a test: ${name}`,
    type: 'CATALOGUE',
    properties,
  });
  if (!id) throw new Error('The backend created a catalogue without an id.');
  return id;
}

interface SentChange {
  method: string;
  path: string;
  ifMatch: string | undefined;
  body: unknown;
}

/**
 * Every write the page sends to the listings. The requests go on to the backend as they are:
 * the route is only how a body can be read, which a request made with `fetch` does not show.
 * An upload's body is its file, which is not read here.
 */
async function writesSentBy(page: Page): Promise<SentChange[]> {
  const writes: SentChange[] = [];
  await page.route(`**${LISTINGS_API}/**`, async (route) => {
    const request = route.request();
    if (request.method() !== 'GET') {
      writes.push({
        method: request.method(),
        path: new URL(request.url()).pathname,
        ifMatch: request.headers()['if-match'],
        body: request.method() === 'POST' ? 'a file' : request.postDataJSON(),
      });
    }
    await route.continue();
  });
  return writes;
}

const section = (page: Page) => page.locator('#listing-catalogue');
const saveValues = (page: Page) =>
  section(page).getByRole('button', { name: 'Save catalogue values' });

async function chooseCatalogue(page: Page, name: string) {
  await page.locator('#listing-catalogue-type').click();
  await page.getByRole('option', { name, exact: true }).click();
  // The list closes with a short animation, and a click during it opens nothing (shared change 26).
  await expect(page.getByRole('listbox')).toHaveCount(0);
}

test('a catalogue is chosen and its values are saved for its latest revision, a refused value is said at its field, a file goes to the listing’s property address, and the listing moves to a newer revision when asked', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const { api } = seededAdministrator;
  const listing = await seed.listing('Lane catalogued lot');
  const catalogueName = uniqueName('Lane catalogue');
  const catalogueId = await madeCatalogue(seededAdministrator, catalogueName, [
    BRAND,
    YEAR,
    CERTIFICATE,
  ]);
  const address = `${LISTINGS_API}/${listing.id}`;
  const writes = await writesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await expect(
      section(page).getByText('No unsaved changes to the catalogue values'),
    ).toBeVisible();
    await expect(saveValues(page)).toBeDisabled();

    // The catalogue brings the fields of its latest revision.
    await chooseCatalogue(page, catalogueName);
    await expect(section(page).getByRole('note')).toContainText(`Revision 1 of ${catalogueName}.`);
    const brand = section(page).getByLabel('Brand');
    const year = section(page).getByLabel('Year');
    await expect(brand).toBeVisible();

    // Nothing entered: the backend knows the rule, and its sentence stands at the field.
    await saveValues(page).click();
    await expect(section(page).getByText('Enter the brand')).toBeVisible();
    await expect(brand).toHaveAttribute('aria-invalid', 'true');
    // Said once, where it belongs: once the save has ended, no message stands beside the one at the field.
    // A message would come a moment after the save has ended: it is waited for before it is said not to be there.
    await expect(saveValues(page)).toBeEnabled();
    await page.waitForTimeout(500);
    // Counted at this moment: an assertion that waits would wait until a message has gone again.
    expect(await page.getByText('Some details are missing or invalid').count()).toBe(0);
    expect(writes[0]).toEqual({
      method: 'PATCH',
      path: address,
      ifMatch: '"0"',
      body: { properties: { typeId: catalogueId, revision: 1, values: {} } },
    });
    // Once the value is another, what was said about it is gone.
    await brand.fill('Nokia');
    await expect(section(page).getByText('Enter the brand')).toHaveCount(0);

    // The certificate is uploaded to the listing's property address; its id is the value.
    await year.fill('2019');
    await section(page).locator('input[type="file"]').setInputFiles({
      name: 'certificate.png',
      mimeType: 'image/png',
      buffer: ONE_DOT,
    });
    // The field holds the file once the upload has answered its id.
    await expect(
      section(page).getByText('Uploading another file replaces this one.'),
    ).toBeVisible();
    await expect(section(page).getByText('certificate.png')).toBeVisible();
    expect(writes[1]).toMatchObject({ method: 'POST', path: `${address}/properties/blobs` });

    await saveValues(page).click();
    await expect(page.getByText('Catalogue values saved')).toBeVisible();
    const saved = (await getListing(api, listing.id)).data.catalogueValues;
    const certificateId = saved?.values.certificate;
    expect(typeof certificateId).toBe('string');
    expect(saved).toEqual({
      typeId: catalogueId,
      revision: 1,
      values: { brand: 'Nokia', year: 2019, certificate: certificateId },
    });
    expect(writes[2]).toEqual({
      method: 'PATCH',
      path: address,
      ifMatch: '"0"',
      body: {
        properties: {
          typeId: catalogueId,
          revision: 1,
          values: { brand: 'Nokia', year: 2019, certificate: certificateId },
        },
      },
    });

    // The details form took the listing's new version, and the catalogue form takes the next.
    await page.locator('#listing-description').fill(`${listing.name}, catalogued`);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    expect(writes[3]).toMatchObject({ method: 'PATCH', ifMatch: '"1"' });
    await year.fill('2020');
    await saveValues(page).click();
    await expect(
      section(page).getByText('No unsaved changes to the catalogue values'),
    ).toBeVisible();
    expect(writes[4]).toMatchObject({ method: 'PATCH', ifMatch: '"2"' });
    await expect(page.getByText(/Someone else changed/)).toHaveCount(0);

    // The catalogue gets a second revision: a field more, which must be filled.
    const catalogue = await getManagedType(api, catalogueId);
    await saveManagedTypeProperties(
      api,
      catalogueId,
      { properties: [BRAND, YEAR, CERTIFICATE, COLOUR], note: 'The colour too' },
      catalogue.etag,
    );
    await page.reload();

    // The listing keeps the revision it was saved with, and is offered the newer one.
    const note = section(page).getByRole('note');
    await expect(note).toContainText(`Revision 1 of ${catalogueName}.`);
    await expect(note).toContainText('Revision 2 is the latest.');
    await expect(section(page).getByLabel('Colour')).toHaveCount(0);
    await note.getByRole('button', { name: 'Use revision 2' }).click();
    await expect(note).toContainText(`Revision 2 of ${catalogueName}.`);
    await expect(note).toContainText('The listing is saved with revision 1');
    // What was entered is kept by its name.
    await expect(section(page).getByLabel('Brand')).toHaveValue('Nokia');
    await expect(section(page).getByLabel('Year')).toHaveValue('2020');
    await expect(section(page).getByText('certificate.png')).toBeVisible();

    await saveValues(page).click();
    await expect(section(page).getByText('Enter the colour')).toBeVisible();
    await section(page).getByLabel('Colour').fill('Blue');
    await saveValues(page).click();
    await expect(
      section(page).getByText('No unsaved changes to the catalogue values'),
    ).toBeVisible();
    expect((await getListing(api, listing.id)).data.catalogueValues).toEqual({
      typeId: catalogueId,
      revision: 2,
      values: { brand: 'Nokia', year: 2020, certificate: certificateId, colour: 'Blue' },
    });

    // The view shows what was saved, by the fields of that revision.
    await page.goto(`${LISTINGS}/${listing.id}/view`);
    await expect(page.getByText(`${catalogueName}, revision 2`)).toBeVisible();
    await expect(page.getByText('Blue', { exact: true })).toBeVisible();
  } finally {
    await deleteListing(api, listing.id);
    await deleteManagedType(api, catalogueId);
  }
});

test('an auctioneer, who may change listings and read the catalogues, replaces a listing’s catalogue by another, gets the saved one back as it was, and keeps a catalogue that was deleted', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const { api } = seededAdministrator;
  const listing = await seed.listing('Lane recatalogued lot');
  const firstName = uniqueName('Lane catalogue one');
  const secondName = uniqueName('Lane catalogue two');
  const firstId = await madeCatalogue(seededAdministrator, firstName, [BRAND]);
  const secondId = await madeCatalogue(seededAdministrator, secondName, [COLOUR]);
  const opened = await getListing(api, listing.id);
  await saveListingCatalogueValues(
    api,
    listing.id,
    { typeId: firstId, revision: 1, values: { brand: 'Nokia' } },
    opened.etag,
  );
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    const note = section(page).getByRole('note');
    await expect(note).toContainText(`Revision 1 of ${firstName}.`);
    await expect(section(page).getByLabel('Brand')).toHaveValue('Nokia');

    // Another catalogue starts empty, and the page says what a save does.
    await chooseCatalogue(page, secondName);
    await expect(note).toContainText(`Revision 1 of ${secondName}.`);
    await expect(note).toContainText('Saving replaces the values of the catalogue');
    await expect(section(page).getByLabel('Brand')).toHaveCount(0);
    await expect(section(page).getByLabel('Colour')).toHaveValue('');

    // The listing's own catalogue comes back as it is saved.
    await chooseCatalogue(page, firstName);
    await expect(section(page).getByLabel('Brand')).toHaveValue('Nokia');
    await expect(saveValues(page)).toBeDisabled();

    // Replaced for good.
    await chooseCatalogue(page, secondName);
    await section(page).getByLabel('Colour').fill('Green');
    await saveValues(page).click();
    await expect(page.getByText('Catalogue values saved')).toBeVisible();
    expect((await getListing(api, listing.id)).data.catalogueValues).toEqual({
      typeId: secondId,
      revision: 1,
      values: { colour: 'Green' },
    });

    // The catalogue is deleted. The listing keeps it, marked, and its values can be changed.
    await deleteManagedType(api, secondId);
    await page.reload();
    await expect(page.locator('#listing-catalogue-type')).toContainText(`${secondName} (deleted)`);
    await expect(note).toContainText('This catalogue was deleted.');
    await section(page).getByLabel('Colour').fill('Red');
    await saveValues(page).click();
    await expect(
      section(page).getByText('No unsaved changes to the catalogue values'),
    ).toBeVisible();
    expect((await getListing(api, listing.id)).data.catalogueValues?.values).toEqual({
      colour: 'Red',
    });
  } finally {
    await deleteListing(api, listing.id);
    await deleteManagedType(api, firstId).catch(() => undefined);
    await deleteManagedType(api, secondId).catch(() => undefined);
  }
});
