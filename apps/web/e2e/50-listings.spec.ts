/**
 * Listings, on the real backend: the list shows each listing with the picture that stands for it
 * and its stock, and is filtered from its address; the view reads the listing, its files and the
 * fields of the catalogue revision it was saved with, each from its own call; a listing an
 * auction was published with is read-only with the reason; one whose stock a draft holds is not
 * deleted; who may only read and change gets no add and no delete.
 *
 * A test works on listings of its own and deletes them. The listing of a published auction
 * cannot be deleted by anyone and stays, as every seeded auction's does.
 */
import {
  deleteListing,
  filesOfListing,
  getAuction,
  getListing,
  isApiProblem,
  listManagedTypeSummaries,
  uploadFile,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import type { ApiSession } from './support/session';

const LISTINGS = `${ROUTES.admin}/listings`;
const LISTINGS_API = '/api/v1/listings';
const ONE_DOT = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');

const png = (name: string) => new File([ONE_DOT], name, { type: 'image/png' });

/** A listing with two pictures, a picture kept as a document and the values of the seeded catalogue. */
async function listingWithEverything(administrator: ApiSession, listingId: string) {
  const place = filesOfListing(listingId);
  await uploadFile(administrator.api, place, png('front.png'));
  const back = await uploadFile(administrator.api, place, png('back.png'));
  await uploadFile(administrator.api, place, png('certificate.png'), { asDocument: true });

  const [catalogue] = await listManagedTypeSummaries(administrator.api, {
    type: 'CATALOGUE',
    phrases: ['Mobile', 'Phones'],
  });
  if (!catalogue?.id || !catalogue.latestRevision) {
    throw new Error('The backend has not its seeded catalogue "Mobile Phones".');
  }
  const held = await getListing(administrator.api, listingId);
  const saved = await administrator.api.PATCH('/api/v1/listings/{id}', {
    params: { path: { id: listingId }, header: { 'If-Match': held.etag } },
    body: {
      // The second picture is chosen: without a choice the first would stand for the listing.
      thumbnailId: back.id,
      properties: {
        typeId: catalogue.id,
        revision: catalogue.latestRevision,
        values: { ram: '8 GB', processor: 'Octa core', camera: '50 MP', screen: '6.1 inches' },
      },
    },
  });
  if (saved.error)
    throw new Error('The listing could not take its thumbnail and catalogue values.');
  return { catalogueId: catalogue.id, thumbnailId: back.id };
}

/** Deletes the listings a test made. One the test deleted itself is gone already. */
async function removeListings(administrator: ApiSession, ids: string[]): Promise<void> {
  for (const id of ids) {
    await deleteListing(administrator.api, id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

/** The paths of everything the page reads from the backend from now on. */
function readsOf(page: Page): string[] {
  const reads: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname.startsWith('/api/')) reads.push(url.pathname);
  });
  return reads;
}

/** Every write the page sends to the listings, as "METHOD path". */
function writesOf(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && path.startsWith(LISTINGS_API)) {
      writes.push(`${request.method()} ${path}`);
    }
  });
  return writes;
}

const rowOf = (page: Page, name: string) =>
  page.getByRole('link', { name, exact: true }).filter({ visible: true }).first();

async function listingOfAuction(administrator: ApiSession, auctionId: string): Promise<string> {
  const auction = await getAuction(administrator.api, auctionId);
  const unit = auction.data.unit as { item?: { id?: string | null } } | null | undefined;
  const id = unit?.item?.id;
  if (!id) throw new Error(`The auction ${auctionId} names no listing.`);
  return id;
}

test('the list shows a listing with its picture and stock and is filtered from its address; the view reads the files and the catalogue values from their own calls; a listing is deleted', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane listed lot');
  const { catalogueId, thumbnailId } = await listingWithEverything(seededAdministrator, listing.id);
  const writes = writesOf(page);
  await browseAs(seededAdministrator);

  try {
    // The address carries the filters: the phrase finds the listing.
    await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(listing.name)}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Listings' })).toBeVisible();
    await expect(rowOf(page, listing.name)).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: listing.name });
    await expect(row).toContainText('1 available');
    // The seed files it under a sub-category of its choice: the row shows that one.
    const filedUnder = (await getListing(seededAdministrator.api, listing.id)).data.subCategory;
    await expect(row).toContainText(filedUnder?.name ?? 'no sub-category');
    // The picture that stands for it comes from the listing's own address, and it loads.
    const picture = row.locator('img');
    await expect(picture).toHaveAttribute(
      'src',
      new RegExp(`${LISTINGS_API}/${listing.id}/thumbnail/content\\?v=${thumbnailId}$`),
    );
    await expect
      .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);

    // The tabs ask the backend for listings with free stock, or without.
    await page.getByRole('tab', { name: /No free stock/ }).click();
    await expect(page).toHaveURL(/stock=none/);
    await expect(
      page.getByText('No listing matches these filters').filter({ visible: true }).first(),
    ).toBeVisible();
    await page.getByRole('tab', { name: /With free stock/ }).click();
    await expect(rowOf(page, listing.name)).toBeVisible();

    // The view: the listing, its files and the fields of its catalogue revision, each by its own call.
    const reads = readsOf(page);
    await rowOf(page, listing.name).click();
    await expect(page).toHaveURL(new RegExp(`${LISTINGS}/${listing.id}/view$`));
    await expect(page.getByRole('heading', { level: 1, name: listing.name })).toBeVisible();
    const pictures = page.getByRole('list', { name: 'Pictures' }).getByRole('listitem');
    await expect(pictures).toHaveCount(2);
    await expect(pictures.filter({ hasText: 'back.png' })).toContainText('Thumbnail');
    await expect(pictures.filter({ hasText: 'front.png' })).not.toContainText('Thumbnail');
    // A picture kept as a document is among the documents.
    await expect(page.getByText('certificate.png')).toBeVisible();
    await expect(page.getByText(/Mobile Phones, revision 1/)).toBeVisible();
    await expect(page.getByText('6.1 inches')).toBeVisible();
    expect(reads).toEqual(
      expect.arrayContaining([
        `${LISTINGS_API}/${listing.id}`,
        `${LISTINGS_API}/${listing.id}/blobs`,
        `/api/v1/meta-data/managed-types/${catalogueId}/revisions/1`,
      ]),
    );
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `${LISTINGS}/${listing.id}/edit`,
    );
    expect(writes).toEqual([]);

    // Deleted from the list, after the dialog said what goes with it.
    await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(listing.name)}`);
    await page
      .getByRole('button', { name: `Delete ${listing.name}` })
      .filter({ visible: true })
      .click();
    const confirm = page.getByRole('alertdialog', { name: `Delete ${listing.name}?` });
    await expect(confirm).toContainText('catalogue values are deleted with it');
    await confirm.getByRole('button', { name: 'Delete listing' }).click();
    await expect(page.getByText(`${listing.name} deleted`)).toBeVisible();
    expect(writes).toEqual([`DELETE ${LISTINGS_API}/${listing.id}`]);
    const gone = await getListing(seededAdministrator.api, listing.id).catch((e: unknown) => e);
    expect(isApiProblem(gone) && gone.code).toBe('listing-not-found');
  } finally {
    await removeListings(seededAdministrator, [listing.id]);
  }
});

test('a listing an auction was published with is read-only with the reason, and one whose stock a draft holds is changed and not deleted', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const published = await seed.auction('PUBLISHED');
  const draft = await seed.auction('DRAFT');
  const usedId = await listingOfAuction(seededAdministrator, published.id);
  const heldId = await listingOfAuction(seededAdministrator, draft.id);
  const used = (await getListing(seededAdministrator.api, usedId)).data;
  const held = (await getListing(seededAdministrator.api, heldId)).data;
  expect(used.editable).toBe(false);
  expect(held).toMatchObject({ editable: true, quantity: { available: 0 } });
  const writes = writesOf(page);
  await browseAs(seededAdministrator);

  // In the list: marked, and both actions say why they do nothing.
  await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(used.name)}`);
  const usedRow = page.getByRole('row').filter({ hasText: used.name });
  await expect(usedRow).toContainText('Used by a published auction');
  const refusedEdit = usedRow.getByRole('button', { name: new RegExp(`^Edit ${used.name}`) });
  await expect(refusedEdit).toHaveAttribute('aria-disabled', 'true');
  await expect(refusedEdit).toHaveAccessibleName(/it can no longer be changed/);
  await expect(
    usedRow.getByRole('button', { name: new RegExp(`^Delete ${used.name}`) }),
  ).toHaveAccessibleName(/it can no longer be deleted/);

  // Its view says it for good, and offers no edit.
  await page.goto(`${LISTINGS}/${usedId}/view`);
  const note = page.getByRole('note');
  await expect(note).toContainText('Used by a published auction');
  await expect(note).toContainText('can no longer be changed or deleted');
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);

  // A draft holds the stock: the listing is changed, and not deleted.
  await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(held.name)}`);
  const heldRow = page.getByRole('row').filter({ hasText: held.name });
  await expect(heldRow).toContainText('0 available');
  await expect(heldRow).toContainText('1 reserved');
  await expect(heldRow.getByRole('link', { name: `Edit ${held.name}` })).toBeVisible();
  await expect(
    heldRow.getByRole('button', { name: new RegExp(`^Delete ${held.name}`) }),
  ).toHaveAccessibleName(/An auction holds stock of this listing/);
  expect(writes).toEqual([]);
});

test('an auctioneer, who may read and change listings, gets the list and the view, the edit, and neither add nor delete', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane read lot');
  const auctioneer = await seed.auctioneer();
  const refused = refusalsTo(page);
  const writes = writesOf(page);
  await browseAs(auctioneer.session);

  try {
    await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(listing.name)}`);
    await expect(rowOf(page, listing.name)).toBeVisible();
    await expect(page.getByRole('link', { name: 'New listing' })).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: new RegExp(`^Delete ${listing.name}`) }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: `Edit ${listing.name}` }).filter({ visible: true }),
    ).toHaveAttribute('href', `${LISTINGS}/${listing.id}/edit`);

    await rowOf(page, listing.name).click();
    await expect(page.getByRole('heading', { level: 1, name: listing.name })).toBeVisible();
    await expect(page.getByText('No pictures yet.')).toBeVisible();
    await expect(page.getByText('No catalogue values yet.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible();
    // A listing without a picture answers 404 for its thumbnail: that is the backend's "none".
    expect(refused.filter((answer) => !answer.includes('/thumbnail/content'))).toEqual([]);
    expect(writes).toEqual([]);
  } finally {
    await removeListings(seededAdministrator, [listing.id]);
  }
});
