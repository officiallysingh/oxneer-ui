/**
 * The details of a listing, on the real backend: a listing is created with its quantity, after
 * a refusal with nothing sent and after a name and a description another listing has were named
 * at their fields; its details are changed with `If-Match`, sending only what changed; the
 * quantity is shown and not changed; a save on a version that is no longer the latest opens the
 * conflict dialog; a listing an auction was published with opens read-only; who may change and
 * not add gets the edit and no page that creates.
 *
 * A test works on listings of its own and deletes them.
 */
import { deleteListing, getAuction, getListing, isApiProblem, updateListing } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const LISTINGS = `${ROUTES.admin}/listings`;
const LISTINGS_API = '/api/v1/listings';

const uniqueName = (purpose: string) =>
  `${purpose} ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

interface SentChange {
  method: string;
  path: string;
  ifMatch: string | undefined;
  body: Record<string, unknown>;
}

/**
 * Every write the page sends to the listings. The requests go on to the backend as they are:
 * the route is only how a body can be read, which a request made with `fetch` does not show.
 */
async function writesSentBy(page: Page): Promise<SentChange[]> {
  const writes: SentChange[] = [];
  await page.route(`**${LISTINGS_API}**`, async (route) => {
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

/** Deletes the listings a test made, by id. One that is gone already is left. */
async function removeListings(administrator: ApiSession, ids: string[]): Promise<void> {
  for (const id of ids) {
    await deleteListing(administrator.api, id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

const idInAddress = (page: Page) =>
  new RegExp(`${LISTINGS}/([0-9a-f]{24})/edit$`).exec(new URL(page.url()).pathname)?.[1] ?? '';

/** Chooses one line of one of the form's two lists. */
async function choose(
  page: Page,
  list: '#listing-category' | '#listing-sub-category',
  name: string,
) {
  await page.locator(list).click();
  await page.getByRole('option', { name, exact: true }).click();
}

const fieldProblem = (page: Page, field: string, sentence: string) =>
  page.locator(`#${field}-field`).getByText(sentence);

test('a listing is created with its quantity, after a refusal with nothing sent and a name and a description another listing has named at their fields', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const other = await seed.listing('Lane taken lot');
  const otherRead = (await getListing(seededAdministrator.api, other.id)).data;
  const categoryName = otherRead.category?.name ?? '';
  const subCategoryName = otherRead.subCategory?.name ?? '';
  const name = uniqueName('Lane made lot');
  const made: string[] = [other.id];
  const writes = await writesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(LISTINGS);
    await page.getByRole('link', { name: 'New listing' }).filter({ visible: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New listing' })).toBeVisible();

    // Refused by the form: what is missing is listed, and nothing is sent.
    await page.getByRole('button', { name: 'Create listing' }).click();
    const summary = page.getByRole('alert').filter({ hasText: 'to create this listing' });
    await expect(summary).toContainText('Enter a name');
    await expect(summary).toContainText('Choose a sub-category');
    await expect(summary).toContainText('Enter how many are in stock');
    expect(writes).toEqual([]);

    // The category narrows the sub-categories; the sub-category is what is saved.
    await choose(page, '#listing-category', categoryName);
    await choose(page, '#listing-sub-category', subCategoryName);
    await page.locator('#listing-quantity').fill('0');
    await page.locator('#listing-name').fill(other.name.toUpperCase());
    await page.locator('#listing-description').fill('A lot of lane fifty, made in the form');
    await page.getByRole('button', { name: 'Create listing' }).click();
    await expect(summary).toContainText('A whole number from 1');
    expect(writes).toEqual([]);

    // The backend refuses a name another listing has, in whatever letters, and names no field.
    await page.locator('#listing-quantity').fill('4');
    await page.getByRole('button', { name: 'Create listing' }).click();
    await expect(fieldProblem(page, 'listing-name', 'Another listing has this name')).toBeVisible();
    expect(writes).toHaveLength(1);

    // And a description another listing has.
    await page.locator('#listing-name').fill(name);
    await page.locator('#listing-description').fill(otherRead.description);
    await page.getByRole('button', { name: 'Create listing' }).click();
    await expect(
      fieldProblem(page, 'listing-description', 'Another listing has this description'),
    ).toBeVisible();
    expect(writes).toHaveLength(2);

    await page.locator('#listing-description').fill(`${name}, made in the form`);
    const tags = page.locator('#listing-tags input');
    await tags.fill('lane50');
    await tags.press('Enter');
    await page.getByRole('button', { name: 'Create listing' }).click();

    // Its own page opens, where the rest is added.
    await expect(page).toHaveURL(new RegExp(`${LISTINGS}/[0-9a-f]{24}/edit$`));
    const id = idInAddress(page);
    made.push(id);
    await expect(page.getByRole('heading', { level: 1, name: `Edit ${name}` })).toBeVisible();
    expect(writes[2]).toMatchObject({
      method: 'POST',
      path: LISTINGS_API,
      body: {
        name,
        description: `${name}, made in the form`,
        quantity: 4,
        subCategory: otherRead.subCategory?.id,
        tags: ['lane50'],
      },
    });

    const created = await getListing(seededAdministrator.api, id);
    expect(created.etag).toBe('"0"');
    expect(created.data).toMatchObject({
      name,
      tags: ['lane50'],
      subCategory: { name: subCategoryName },
      category: { name: categoryName },
      quantity: { available: 4 },
      editable: true,
    });
  } finally {
    await removeListings(seededAdministrator, made);
  }
});

test('the details are changed with If-Match, sending only what changed; the quantity is shown and not changed; a description is replaced and not removed', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane changed lot');
  const renamed = uniqueName('Lane renamed lot');
  const writes = await writesSentBy(page);
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await expect(page.locator('#listing-name')).toHaveValue(listing.name);
    // The quantity is no field: the stock is shown as it is.
    await expect(page.locator('#listing-quantity')).toHaveCount(0);
    await expect(page.getByText('1 in all.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save details' })).toBeDisabled();

    await page.locator('#listing-name').fill(renamed);
    const tags = page.locator('#listing-tags input');
    await tags.fill('lane50');
    await tags.press('Enter');
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    expect(writes[0]).toEqual({
      method: 'PATCH',
      path: `${LISTINGS_API}/${listing.id}`,
      ifMatch: '"0"',
      body: { name: renamed, tags: ['lane50'] },
    });

    // The next save goes out with the version the first one left, without a reload between.
    await page.locator('#listing-description').fill('');
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(
      fieldProblem(page, 'listing-description', 'A description can be replaced, not removed'),
    ).toBeVisible();
    expect(writes).toHaveLength(1);

    await page.locator('#listing-description').fill(`${renamed}, described anew`);
    await page.locator('#listing-tags [aria-label="Remove lane50"]').click();
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('No unsaved changes to the details')).toBeVisible();
    expect(writes[1]).toEqual({
      method: 'PATCH',
      path: `${LISTINGS_API}/${listing.id}`,
      ifMatch: '"1"',
      body: { description: `${renamed}, described anew`, tags: [] },
    });
    await expect(page.getByText(/Someone else changed/)).toHaveCount(0);

    const saved = await getListing(seededAdministrator.api, listing.id);
    expect(saved.etag).toBe('"2"');
    expect(saved.data).toMatchObject({
      name: renamed,
      description: `${renamed}, described anew`,
      tags: [],
      quantity: { available: 1 },
    });
  } finally {
    await removeListings(seededAdministrator, [listing.id]);
  }
});

test('a save on a version that is no longer the latest opens the conflict dialog, and what was typed is kept', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const listing = await seed.listing('Lane contested lot');
  const typed = uniqueName('Lane typed lot');
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await expect(page.locator('#listing-name')).toHaveValue(listing.name);
    await page.locator('#listing-name').fill(typed);

    // Someone else changes the listing while the form is open.
    const held = await getListing(seededAdministrator.api, listing.id);
    await updateListing(seededAdministrator.api, listing.id, { tags: ['elsewhere'] }, held.etag);

    await page.getByRole('button', { name: 'Save details' }).click();
    const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this listing' });
    await expect(conflict).toBeVisible();
    await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();
    await expect(conflict).toBeHidden();

    // The other change is there, and what was typed is still typed.
    await expect(page.locator('#listing-tags')).toContainText('elsewhere');
    await expect(page.locator('#listing-name')).toHaveValue(typed);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();

    const saved = (await getListing(seededAdministrator.api, listing.id)).data;
    expect(saved).toMatchObject({ name: typed, tags: ['elsewhere'] });
  } finally {
    await removeListings(seededAdministrator, [listing.id]);
  }
});

test('a listing an auction was published with opens read-only on its edit page; an auctioneer, who may change and not add, gets the edit and no page that creates', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const published = await seed.auction('PUBLISHED');
  const auction = await getAuction(seededAdministrator.api, published.id);
  const usedId = (auction.data.unit as { item?: { id?: string } } | null)?.item?.id ?? '';
  const listing = await seed.listing('Lane auctioneer lot');
  const renamed = uniqueName('Lane auctioneer renamed');
  const auctioneer = await seed.auctioneer();
  const refused = refusalsTo(page);
  const writes = await writesSentBy(page);
  await browseAs(auctioneer.session);

  try {
    // Read-only for good: the page says why and shows no form.
    await page.goto(`${LISTINGS}/${usedId}/edit`);
    await expect(page.getByRole('note')).toContainText('Used by a published auction');
    await expect(page.locator('#listing-name')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save details' })).toHaveCount(0);

    // No page that creates, and nothing asked for it.
    await page.goto(`${LISTINGS}/new`);
    await expect(page.getByText('You don’t have access to this page')).toBeVisible();
    await expect(page.locator('#listing-name')).toHaveCount(0);

    // The edit, which the role holds.
    await page.goto(`${LISTINGS}/${listing.id}/edit`);
    await page.locator('#listing-name').fill(renamed);
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByText('Details saved')).toBeVisible();
    expect(writes).toEqual([
      {
        method: 'PATCH',
        path: `${LISTINGS_API}/${listing.id}`,
        ifMatch: '"0"',
        body: { name: renamed },
      },
    ]);
    // A listing without a picture answers 404 for its thumbnail: that is the backend's "none".
    expect(refused.filter((answer) => !answer.includes('/thumbnail/content'))).toEqual([]);
  } finally {
    await removeListings(seededAdministrator, [listing.id]);
  }
});
