/**
 * The journey of track 50, on the real backend: what an auction is made from is set up through
 * the admin's screens, in the order a person would. A category with a sub-category, a catalogue
 * with a field, and a listing in that sub-category with a picture and the catalogue's value;
 * the listing is then found by the call the auction wizard's picker makes.
 *
 * And the admin's start: `/admin` leads a person to an area they may open, the menu offers only
 * such areas, and an area they may not open says so.
 *
 * Everything the journey makes has a name of its own and is deleted in the end. The catalogue
 * can only be marked deleted once the listing was saved with it (BF-50-10).
 */
import {
  deleteCategory,
  deleteListing,
  deleteManagedType,
  getListing,
  getListingThumbnail,
  listCategories,
  listManagedTypes,
  listSubCategories,
  searchAuctionListings,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import type { ApiSession } from './support/session';

const CATEGORIES = `${ROUTES.admin}/master/categories`;
const CATALOGUES = `${ROUTES.admin}/metadata/listing-catalogs`;
const LISTINGS = `${ROUTES.admin}/listings`;
const BANKS = `${ROUTES.admin}/master/banks`;
const NO_ACCESS = /You don’t have access/;
const ONE_DOT = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

async function choose(page: Page, list: string, option: string) {
  await page.locator(list).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Takes away what the journey made, whatever step it reached. */
async function remove(
  administrator: ApiSession,
  made: { listing: string; catalogue: string; category: string },
): Promise<void> {
  const { api } = administrator;
  // Each in its turn, and each whatever became of the one before: the listing holds the catalogue
  // and the sub-category, and a delete that fails must not leave the rest in everybody's database.
  const removals = [
    async () => {
      const listings = await searchAuctionListings(api, { phrase: made.listing });
      for (const listing of listings.content ?? []) {
        if (listing.name === made.listing && listing.id) await deleteListing(api, listing.id);
      }
    },
    async () => {
      const found = await listManagedTypes(api, { type: 'CATALOGUE', phrases: [made.catalogue] });
      for (const catalogue of found.content) {
        if (catalogue.name === made.catalogue) await deleteManagedType(api, catalogue.id);
      }
    },
    async () => {
      for (const category of await listCategories(api)) {
        if (category.name === made.category && category.id) await deleteCategory(api, category.id);
      }
    },
  ];
  for (const removal of removals) {
    await removal().catch((problem: unknown) =>
      console.warn('Left behind by the journey:', problem),
    );
  }
}

test('a category, a catalogue and a listing with a picture and its catalogue value are made through the screens, and the auction wizard’s picker finds the listing', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const { api } = seededAdministrator;
  const made = {
    category: uniqueName('Lane journey goods'),
    // Named after the seeded "Mobile": the seed files every lane's new listing under the first
    // sub-category by name (shared change 28), and this one is deleted in the end.
    subCategory: uniqueName('Track fifty phones'),
    catalogue: uniqueName('Lane journey sheet'),
    listing: uniqueName('Lane journey lot'),
  };
  await browseAs(seededAdministrator);

  try {
    // 1. Master data: a category, and a sub-category under it.
    await page.goto(CATEGORIES);
    await page.getByRole('link', { name: 'Add category' }).click();
    await page.getByLabel(/^Name/).fill(made.category);
    await page.getByTitle('🔥').click();
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    await page.getByLabel('Search categories').fill(made.category);
    await page.getByRole('link', { name: `Add a sub-category to ${made.category}` }).click();
    await page.getByLabel(/^Name/).fill(made.subCategory);
    await page.getByRole('button', { name: 'Add sub-category' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    const subCategory = (await listSubCategories(api)).find(
      (candidate) => candidate.name === made.subCategory,
    );
    expect(subCategory?.category?.name).toBe(made.category);

    // 2. Templates: a catalogue with one field.
    await page.goto(`${CATALOGUES}/new`);
    await page.locator('#template-name').fill(made.catalogue);
    await page.locator('#template-description').fill(`What a phone tells: ${made.catalogue}`);
    await page.getByRole('button', { name: 'Add field', exact: true }).click();
    await page.locator('#field-properties-0-label').fill('Brand');
    await page.locator('#field-properties-0-label').blur();
    await page.getByRole('button', { name: 'Create catalogue' }).click();
    await expect(page.getByText(`${made.catalogue} created`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${CATALOGUES}$`));

    // 3. The listing: its details first, then its picture and what the catalogue asks.
    await page.goto(LISTINGS);
    await page.getByRole('link', { name: 'New listing' }).first().click();
    await page.locator('#listing-name').fill(made.listing);
    await page.locator('#listing-description').fill(`Five phones: ${made.listing}`);
    await choose(page, '#listing-category', made.category);
    await choose(page, '#listing-sub-category', made.subCategory);
    await page.locator('#listing-quantity').fill('5');
    await page.getByRole('button', { name: 'Create listing' }).click();
    await expect(page).toHaveURL(new RegExp(`${LISTINGS}/[0-9a-f]{24}/edit$`));
    const listingId = new URL(page.url()).pathname.split('/').at(-2) ?? '';

    await page.locator('#listing-files input[type="file"]').setInputFiles({
      name: 'front.png',
      mimeType: 'image/png',
      buffer: ONE_DOT,
    });
    const pictures = page.getByRole('list', { name: 'Pictures' }).getByRole('listitem');
    await expect(pictures).toHaveCount(1);
    await expect(pictures).toContainText('Thumbnail');

    const values = page.locator('#listing-catalogue');
    await choose(page, '#listing-catalogue-type', made.catalogue);
    await values.getByLabel('Brand').fill('Nokia');
    await values.getByRole('button', { name: 'Save catalogue values' }).click();
    await expect(page.getByText('Catalogue values saved')).toBeVisible();

    // Read back from the backend: the listing as the screens made it.
    const listing = (await getListing(api, listingId)).data;
    expect(listing).toMatchObject({
      name: made.listing,
      editable: true,
      quantity: { available: 5 },
      category: { name: made.category },
      subCategory: { name: made.subCategory },
    });
    expect(listing.catalogueValues).toMatchObject({ revision: 1, values: { brand: 'Nokia' } });
    expect(await getListingThumbnail(api, listingId)).toMatchObject({
      fileName: 'front.png',
      type: 'IMAGE',
    });

    // 4. The list shows it with its picture and its stock.
    await page.goto(`${LISTINGS}?phrases=${encodeURIComponent(made.listing)}`);
    const row = page.getByRole('row', { name: new RegExp(made.listing) });
    await expect(row).toContainText('5 available');
    // Found by the search, not by its place among all listings: it is the only row.
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(row.locator('img[data-slot="picture"]')).toBeVisible();

    // 5. The auction wizard's picker asks for listings with free stock by a part of the name.
    const offered = await searchAuctionListings(api, {
      phrase: made.listing,
      withFreeStock: true,
    });
    expect(offered.content?.map((candidate) => candidate.id)).toEqual([listingId]);
    expect(offered.content?.[0]).toMatchObject({
      name: made.listing,
      available: true,
      subCategory: { name: made.subCategory },
    });
  } finally {
    await remove(seededAdministrator, made);
  }
});

test('the admin starts an auctioneer in an area they may open, its menu leads only to such areas, and an area they may not open says so', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);

  await page.goto(ROUTES.admin);
  await expect(page).toHaveURL(new RegExp(`${ROUTES.admin}/auctions$`));

  // Every entry the menu offers opens: none of them is a page without access.
  const menu = page.getByRole('navigation', { name: 'Admin' });
  await expect(menu.getByRole('link', { name: 'Auctions' })).toBeVisible();
  const offered = await menu
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  expect(offered).not.toContain(BANKS);
  for (const address of offered) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(NO_ACCESS)).toHaveCount(0);
  }

  // The banks are not an auctioneer's to read: the address says so, and asks the backend nothing.
  const asked: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/') && pathname.includes('/banks')) asked.push(pathname);
  });
  await page.goto(BANKS);
  await expect(page.getByText(NO_ACCESS)).toBeVisible();
  expect(asked).toEqual([]);
});
