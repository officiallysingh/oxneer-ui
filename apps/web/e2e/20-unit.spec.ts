/**
 * The unit of an auction on the real backend: a single unit of one piece and of several, and a
 * bundle, each saved and read back; the kind of unit fixed once the auction exists; and the
 * backend's refusal of a quantity above the stock and of a price with too many decimals said on
 * its field (brief B1; setup.md, "The unit", "Listing: what a unit is made of").
 */
import { getAuction, nameOf } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { AUCTIONS, freeStockOf, openSetup, seedListingWithStock } from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const SAVE = 'Save & continue';
const EDIT_PAGE = /\/admin\/auctions\/([0-9a-f]{24})\/edit\?step=2$/;
const BUNDLE = /^Bundle of identical or different items/;
const SINGLE = /^Single Item/;

const search = (page: Page) => page.getByRole('combobox', { name: 'Search listings' });
const rows = (page: Page) =>
  page.getByRole('list', { name: 'Listings of the unit' }).getByRole('listitem');
const quantityOf = (page: Page, listingName: string) =>
  page.getByRole('spinbutton', { name: `Quantity of ${listingName}` });

async function pick(page: Page, listingName: string): Promise<void> {
  await search(page).fill(listingName);
  await page.getByRole('option', { name: new RegExp(listingName) }).click();
  await expect(quantityOf(page, listingName)).toBeVisible();
}

async function unitOf(viewer: ApiSession, auctionId: string) {
  const { data: auction } = await getAuction(viewer.api, auctionId, ['unit']);
  return auction.unit;
}

/** SINGLE_UNIT or BUNDLE. */
function kindOf(unit: Awaited<ReturnType<typeof unitOf>>): string | undefined {
  return unit ? nameOf(unit.type) : undefined;
}

/** Fills what a new auction needs besides its unit, and waits for the creator to be named. */
async function startNewAuction(page: Page, title: string): Promise<void> {
  await page.goto(`${AUCTIONS}/new`);
  await expect(
    page.getByRole('list', { name: 'Auctioneers of this auction' }).getByRole('listitem'),
  ).toHaveCount(1);
  await page.getByLabel('Title', { exact: true }).fill(title);
}

async function saveNew(page: Page): Promise<string> {
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page).toHaveURL(EDIT_PAGE, { timeout: 30_000 });
  return EDIT_PAGE.exec(page.url())?.[1] ?? '';
}

async function saveChange(page: Page): Promise<void> {
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
}

test('a single unit of several pieces is saved, read back and changed; its kind is fixed, and the backend’s refusals show on their fields', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones for a unit', 5);
  await browseAs(auctioneer.session);

  // A new auction: two of the five phones.
  await startNewAuction(page, `Unit ${uniqueName('auction')}`);
  await pick(page, phones.name);
  await expect(page.getByText('Up to 5 can be taken')).toBeVisible();
  await quantityOf(page, phones.name).fill('2');
  // The first listing names the unit.
  await expect(page.locator('#unitName')).toHaveValue(phones.name);
  await page.locator('#openingPrice').fill('45000.5');
  const auctionId = await saveNew(page);

  const created = await unitOf(auctioneer.session, auctionId);
  expect(created).toMatchObject({
    name: phones.name,
    item: { id: phones.id, name: phones.name, quantity: 2 },
    openingPrice: 45000.5,
  });
  expect(kindOf(created)).toBe('SINGLE_UNIT');
  const unitId = created?.id;
  expect(unitId).toBeTruthy();
  expect(await freeStockOf(auctioneer.session, phones.id)).toBe(3);

  // Read back by the screen. The kind of unit can no longer change.
  await openSetup(page, auctionId, 1);
  await expect(quantityOf(page, phones.name)).toHaveValue('2');
  await expect(page.locator('#openingPrice')).toHaveValue('45000.5');
  await expect(page.getByRole('radio', { name: SINGLE })).toBeChecked();
  await expect(page.getByRole('radio', { name: BUNDLE })).toBeDisabled();
  await expect(page.getByText(/The unit type is chosen when the auction is created/)).toBeVisible();
  // The three that are free and the two the unit holds.
  await expect(page.getByText('Up to 5 can be taken')).toBeVisible();

  // Changed: another name, three pieces, another price. The unit keeps its id.
  await page.locator('#unitName').fill('Three phones');
  await quantityOf(page, phones.name).fill('3');
  await page.locator('#openingPrice').fill('50000');
  await saveChange(page);
  const changed = await unitOf(auctioneer.session, auctionId);
  expect(changed).toMatchObject({
    id: unitId,
    name: 'Three phones',
    item: { id: phones.id, quantity: 3 },
    openingPrice: 50000,
  });
  expect(await freeStockOf(auctioneer.session, phones.id)).toBe(2);

  // More than the stock: the row says how many can be taken, the backend refuses the save.
  await openSetup(page, auctionId, 1);
  await expect(page.locator('#unitName')).toHaveValue('Three phones');
  await quantityOf(page, phones.name).fill('9');
  await expect(page.getByText('Only 5 can be taken')).toBeVisible();
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByText('Not enough quantity available for auction')).toBeVisible();
  await expect(search(page)).toBeFocused();
  expect((await unitOf(auctioneer.session, auctionId))?.openingPrice).toBe(50000);
  expect(await freeStockOf(auctioneer.session, phones.id)).toBe(2);

  // A price with more decimals than the currency has: the backend's sentence on the price.
  await quantityOf(page, phones.name).fill('3');
  await page.locator('#openingPrice').fill('100.005');
  await page.getByRole('button', { name: SAVE }).click();
  await expect(
    page.getByText('The opening price ₹100.005 has more decimals than the currency allows (2)'),
  ).toBeVisible();
  await expect(page.locator('#openingPrice')).toBeFocused();
  expect((await unitOf(auctioneer.session, auctionId))?.openingPrice).toBe(50000);

  // Put right, it is saved.
  await page.locator('#openingPrice').fill('100.5');
  await saveChange(page);
  expect((await unitOf(auctioneer.session, auctionId))?.openingPrice).toBe(100.5);
});

test('a single unit of one piece takes the listing’s last piece, which no other auction can then pick', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const watch = await seedListingWithStock(seededAdministrator, 'One watch', 1);
  await browseAs(auctioneer.session);

  await startNewAuction(page, `Unit ${uniqueName('auction')}`);
  await pick(page, watch.name);
  await expect(page.getByText('Up to 1 can be taken')).toBeVisible();
  await page.locator('#openingPrice').fill('12000');
  const auctionId = await saveNew(page);

  expect(await unitOf(auctioneer.session, auctionId)).toMatchObject({
    item: { id: watch.id, quantity: 1 },
    openingPrice: 12000,
  });
  expect(await freeStockOf(auctioneer.session, watch.id)).toBe(0);

  // Another new auction no longer finds it: its stock is held.
  await page.goto(`${AUCTIONS}/new`);
  await search(page).fill(watch.name);
  await expect(page.getByText(/No listing with free stock matches/)).toBeVisible();
});

test('a bundle of two listings is saved, read back and changed, and gives back the stock of a listing taken out', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phone = await seedListingWithStock(seededAdministrator, 'Phone of a bundle', 4);
  const cover = await seedListingWithStock(seededAdministrator, 'Cover of a bundle', 6);
  await browseAs(auctioneer.session);

  await startNewAuction(page, `Bundle ${uniqueName('auction')}`);
  await page.getByRole('radio', { name: BUNDLE }).click();
  await pick(page, phone.name);
  await pick(page, cover.name);
  await expect(rows(page)).toHaveCount(2);
  await quantityOf(page, cover.name).fill('2');
  await page.locator('#unitName').fill('Phone with two covers');
  await page.locator('#openingPrice').fill('90000');
  const auctionId = await saveNew(page);

  const created = await unitOf(auctioneer.session, auctionId);
  expect(kindOf(created)).toBe('BUNDLE');
  // The backend answers a bundle's listings in an order of its own.
  expect(created).toMatchObject({
    name: 'Phone with two covers',
    items: expect.arrayContaining([
      expect.objectContaining({ id: phone.id, name: phone.name, quantity: 1 }),
      expect.objectContaining({ id: cover.id, name: cover.name, quantity: 2 }),
    ]),
    openingPrice: 90000,
  });
  expect(await freeStockOf(auctioneer.session, cover.id)).toBe(4);

  // Read back: both rows, and the kind fixed the other way round.
  await openSetup(page, auctionId, 1);
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole('radio', { name: BUNDLE })).toBeChecked();
  await expect(page.getByRole('radio', { name: SINGLE })).toBeDisabled();
  await expect(quantityOf(page, cover.name)).toHaveValue('2');

  // The covers go out, the phones go up to three.
  await page.getByRole('button', { name: `Remove ${cover.name}` }).click();
  await quantityOf(page, phone.name).fill('3');
  await saveChange(page);
  const changed = await unitOf(auctioneer.session, auctionId);
  expect(changed).toMatchObject({
    id: created?.id,
    items: [{ id: phone.id, quantity: 3 }],
  });
  expect(changed && 'items' in changed ? changed.items : []).toHaveLength(1);
  expect(await freeStockOf(auctioneer.session, cover.id)).toBe(6);
  expect(await freeStockOf(auctioneer.session, phone.id)).toBe(1);
});
