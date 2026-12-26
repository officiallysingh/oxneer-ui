/**
 * The files of a listing, on the real backend: pictures and a document are uploaded to the
 * listing's own address from its edit page, listed and offered for download; the first picture
 * stands for the listing until another is chosen, which is saved on the listing with `If-Match`
 * and leaves the details form on the new version; the delete of the chosen picture gives the
 * thumbnail back to the first; a file the backend refuses stays in the line with its reason.
 *
 * A test works on a listing of its own and deletes it.
 */
import { deleteListing, filesOfListing, getListing, listFiles, updateListing } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';

const LISTINGS = `${ROUTES.admin}/listings`;
const LISTINGS_API = '/api/v1/listings';
const ONE_DOT = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');

const png = (name: string) => ({ name, mimeType: 'image/png', buffer: ONE_DOT });

const fileInput = (page: Page) => page.locator('#listing-files input[type="file"]');
const pictures = (page: Page) => page.getByRole('list', { name: 'Pictures' }).getByRole('listitem');

interface SentChange {
  method: string;
  path: string;
  search: string;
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
      const url = new URL(request.url());
      const isUpload = request.method() === 'POST';
      writes.push({
        method: request.method(),
        path: url.pathname,
        search: url.search,
        ifMatch: request.headers()['if-match'],
        body: isUpload ? 'a file' : request.postDataJSON(),
      });
    }
    await route.continue();
  });
  return writes;
}

test('pictures and a document are uploaded, the thumbnail is chosen and given back by a delete, and the details form stays on the listing’s version', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane pictured lot');
  const place = filesOfListing(listing.id);
  const blobs = `${LISTINGS_API}/${listing.id}/blobs`;
  const writes = await writesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await expect(page.getByText('No pictures yet.')).toBeVisible();
    await expect(page.getByText('0 of 50 files.')).toBeVisible();

    // Two pictures, one after the other; each is the listing's at once.
    await fileInput(page).setInputFiles([png('front.png'), png('back.png')]);
    await expect(pictures(page)).toHaveCount(2);
    // A photographed certificate is kept as a document.
    await page.getByRole('checkbox', { name: 'Keep pictures as documents' }).check();
    await fileInput(page).setInputFiles(png('certificate.png'));
    await expect(page.getByText('3 of 50 files.')).toBeVisible();
    await expect(pictures(page)).toHaveCount(2);
    expect(writes.map((write) => `${write.method} ${write.path}${write.search}`)).toEqual([
      `POST ${blobs}`,
      `POST ${blobs}`,
      `POST ${blobs}?document=true`,
    ]);

    const stored = await listFiles(seededAdministrator.api, place);
    const idOf = (name: string) => stored.find((file) => file.fileName === name)?.id ?? '';
    expect(stored.map((file) => `${file.fileName} ${file.type}`)).toEqual([
      'front.png IMAGE',
      'back.png IMAGE',
      'certificate.png DOCUMENT',
    ]);

    // The first picture uploaded stands for the listing: nothing was chosen.
    const front = pictures(page).filter({ hasText: 'front.png' });
    const back = pictures(page).filter({ hasText: 'back.png' });
    await expect(front).toContainText('Thumbnail');
    await expect(back).not.toContainText('Thumbnail');
    await expect(front.getByRole('button', { name: /as the thumbnail/ })).toHaveCount(0);
    await expect(back.getByRole('link', { name: 'Download back.png' })).toHaveAttribute(
      'href',
      new RegExp(`${blobs}/${idOf('back.png')}/download$`),
    );
    // The document is among the documents, with what the backend read it as.
    const documents = page.locator('[data-slot="file-list"]').getByRole('listitem');
    await expect(documents).toHaveCount(1);
    await expect(documents).toContainText('certificate.png');
    await expect(documents).toContainText('Document');

    // Chosen: saved on the listing with the version it has.
    await back.getByRole('button', { name: 'Use back.png as the thumbnail' }).click();
    await expect(page.getByText('back.png is the thumbnail now')).toBeVisible();
    await expect(back).toContainText('Thumbnail');
    await expect(front).not.toContainText('Thumbnail');
    expect(writes[3]).toEqual({
      method: 'PATCH',
      path: `${LISTINGS_API}/${listing.id}`,
      search: '',
      ifMatch: '"0"',
      body: { thumbnailId: idOf('back.png') },
    });
    expect((await getListing(seededAdministrator.api, listing.id)).data.thumbnailId).toBe(
      idOf('back.png'),
    );

    // The details form took the listing's new version: its save is not refused, and nobody is blamed.
    await expect(page.getByText(/Someone else changed/)).toHaveCount(0);
    await page.locator('#listing-description').fill(`${listing.name}, with pictures`);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    expect(writes[4]).toMatchObject({ method: 'PATCH', ifMatch: '"1"' });

    // The chosen picture is deleted: the dialog says what follows, and the first picture stands again.
    await back.getByRole('button', { name: 'Delete back.png' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete back.png?' });
    await expect(confirm).toContainText('It is the thumbnail');
    await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(pictures(page)).toHaveCount(1);
    await expect(front).toContainText('Thumbnail');
    expect(writes[5]).toMatchObject({
      method: 'DELETE',
      path: `${blobs}/${idOf('back.png')}`,
    });
    const afterDelete = await getListing(seededAdministrator.api, listing.id);
    expect(afterDelete.data.thumbnailId).toBeNull();
    expect(afterDelete.etag).toBe('"3"');

    // That delete moved the listing's version too, and the form holds it.
    await page.locator('#listing-description').fill(`${listing.name}, with one picture`);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('No unsaved changes to the details')).toBeVisible();
    expect(writes[6]).toMatchObject({ method: 'PATCH', ifMatch: '"3"' });
    await expect(page.getByText(/Someone else changed/)).toHaveCount(0);

    // The document is deleted from its own list.
    await documents.getByRole('button', { name: 'Delete certificate.png' }).click();
    await page
      .getByRole('alertdialog', { name: 'Delete certificate.png?' })
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(page.getByText('No videos or documents yet.')).toBeVisible();
    await expect(page.getByText('1 of 50 files.')).toBeVisible();
    expect((await listFiles(seededAdministrator.api, place)).map((file) => file.fileName)).toEqual([
      'front.png',
    ]);

    // The view shows what is left, read from the same addresses.
    await page.goto(`${LISTINGS}/${listing.id}/view`);
    await expect(pictures(page)).toHaveCount(1);
    await expect(pictures(page)).toContainText('Thumbnail');
  } finally {
    await deleteListing(seededAdministrator.api, listing.id);
  }
});

test('a file deleted after someone else changed the listing leaves the forms on the version they hold: the save is refused, as it would be without the delete', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane guarded lot');
  const elsewhere = `${listing.name}, as someone else describes it`;
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await page.getByRole('checkbox', { name: 'Keep pictures as documents' }).check();
    await fileInput(page).setInputFiles(png('certificate.png'));
    await expect(page.getByText('1 of 50 files.')).toBeVisible();

    // The person types, and someone else changes the listing meanwhile.
    await page.locator('#listing-description').fill(`${listing.name}, as I describe it`);
    const held = await getListing(seededAdministrator.api, listing.id);
    await updateListing(seededAdministrator.api, listing.id, { description: elsewhere }, held.etag);

    // The delete of a document does not move the listing's version, and is no reason to take a new one.
    const documents = page.locator('[data-slot="file-list"]').getByRole('listitem');
    await documents.getByRole('button', { name: 'Delete certificate.png' }).click();
    await page
      .getByRole('alertdialog', { name: 'Delete certificate.png?' })
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(page.getByText('0 of 50 files.')).toBeVisible();

    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(
      page.getByRole('alertdialog', { name: 'Someone else changed this listing' }),
    ).toBeVisible();
    expect((await getListing(seededAdministrator.api, listing.id)).data.description).toBe(
      elsewhere,
    );
  } finally {
    await deleteListing(seededAdministrator.api, listing.id);
  }
});

test('a file the backend refuses stays in the line with the backend’s reason, and is dismissed', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane refused lot');
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await expect(page.getByText('0 of 50 files.')).toBeVisible();

    // What a file is the backend reads from its content: this one begins as an archive does.
    await fileInput(page).setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from('PK\u0003\u0004 an archive, whatever its name says'),
    });
    const refused = page.getByRole('list', { name: 'Uploads' }).getByRole('listitem');
    await expect(refused.getByRole('alert')).toBeVisible();
    await expect(page.getByText('0 of 50 files.')).toBeVisible();
    await refused.getByRole('button', { name: 'Dismiss photo.png' }).click();
    await expect(refused).toHaveCount(0);
    expect(await listFiles(seededAdministrator.api, filesOfListing(listing.id))).toEqual([]);
  } finally {
    await deleteListing(seededAdministrator.api, listing.id);
  }
});
