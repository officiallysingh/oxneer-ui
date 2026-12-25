/**
 * What an auction is listed under, on the real backend: a new auction starts with its listing's
 * sub-category and takes more, chosen by category first; a later change is sent whole and read
 * back as the auction holds it; none is stopped by the screen; and one the master data no longer
 * has is refused in the backend's sentence (brief B1; setup.md, "Create", "Edit", "Master").
 */
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import {
  GOODS,
  SAVE_AND_CONTINUE,
  SERVICES,
  ensureFilingCategory,
  filedUnder,
  openSetup,
  pickListing,
  saveBasicsChange,
  saveNewAuction,
  seedListingWithStock,
  startNewAuction,
} from './20-support';
import { expect, test } from './support/fixtures';

const categories = (page: Page) => page.getByRole('combobox', { name: 'Categories', exact: true });
const subCategories = (page: Page) =>
  page.getByRole('combobox', { name: 'Sub-categories', exact: true });

/** Opens a picker, narrows its list to a name, takes that option and closes the list again. */
async function choose(page: Page, picker: Locator, search: string, name: string): Promise<void> {
  // By the keyboard: a click in the middle of the field can land on a chosen one's remove button.
  await picker.focus();
  await picker.press('Enter');
  // The list belongs to the picker's own box, next to it.
  const box = picker.locator('xpath=..');
  await box.getByRole('textbox', { name: search }).fill(name);
  await box.getByRole('option', { name: new RegExp(name) }).click();
  await page.getByText('Listed under', { exact: true }).click();
  await expect(box.getByRole('listbox')).toHaveCount(0);
}

const chooseCategory = (page: Page, name: string) =>
  choose(page, categories(page), 'Search categories', name);
const chooseSubCategory = (page: Page, name: string) =>
  choose(page, subCategories(page), 'Search sub-categories', name);

test('an auction is listed under sub-categories chosen by category: with the create, changed later, never none', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  await ensureFilingCategory(seededAdministrator, GOODS);
  await ensureFilingCategory(seededAdministrator, SERVICES);
  const phones = await seedListingWithStock(seededAdministrator, 'Phones to file', 2);
  await browseAs(auctioneer.session);

  // A new auction starts out listed under what its listing is filed under.
  await startNewAuction(page, `Filed ${uniqueName('auction')}`);
  await expect(page.getByText('0 of 15 chosen.')).toBeVisible();
  await pickListing(page, phones.name);
  await expect(page.getByText('1 of 15 chosen.')).toBeVisible();
  const startedUnder = await subCategories(page)
    .getByRole('button', { name: /^Remove / })
    .count();
  expect(startedUnder).toBe(1);

  // A category first, then one of its sub-categories.
  await chooseCategory(page, SERVICES.name);
  await chooseSubCategory(page, 'Setup service B');
  await expect(page.getByText('2 of 15 chosen.')).toBeVisible();
  await page.locator('#openingPrice').fill('45000');
  const auctionId = await saveNewAuction(page);

  const created = await filedUnder(auctioneer.session, auctionId);
  expect(created.subCategories).toHaveLength(2);
  expect(created.subCategories).toContain('Setup service B');
  expect(created.categories).toContain(SERVICES.name);
  const listingsCategory = created.categories.find((name) => name !== SERVICES.name) ?? '';
  expect(listingsCategory).not.toBe('');

  // Read back by the screen, with the categories of what is chosen.
  await openSetup(page, auctionId, 1);
  await expect(page.getByText('2 of 15 chosen.')).toBeVisible();
  await expect(subCategories(page).getByText('Setup service B')).toBeVisible();
  await expect(categories(page).getByText(SERVICES.name)).toBeVisible();
  await expect(categories(page).getByText(listingsCategory, { exact: true })).toBeVisible();

  // The listing's category goes out and takes its sub-category along; two of another come in.
  await categories(page)
    .getByRole('button', { name: `Remove ${listingsCategory}` })
    .click();
  await expect(page.getByText('1 of 15 chosen.')).toBeVisible();
  await chooseCategory(page, GOODS.name);
  await chooseSubCategory(page, 'Setup lot 02');
  await chooseSubCategory(page, 'Setup lot 01');
  await saveBasicsChange(page);
  expect(await filedUnder(auctioneer.session, auctionId)).toEqual({
    subCategories: ['Setup lot 01', 'Setup lot 02', 'Setup service B'],
    categories: [GOODS.name, SERVICES.name],
  });

  // None at all: the screen says so where they are chosen, and nothing is sent.
  await openSetup(page, auctionId, 1);
  await expect(page.getByText('3 of 15 chosen.')).toBeVisible();
  await categories(page)
    .getByRole('button', { name: `Remove ${GOODS.name}` })
    .click();
  await categories(page)
    .getByRole('button', { name: `Remove ${SERVICES.name}` })
    .click();
  await expect(page.getByText('0 of 15 chosen.')).toBeVisible();
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('Choose at least one sub-category for the auction to be listed under.'),
  ).toBeVisible();
  await expect(subCategories(page)).toBeFocused();
  expect((await filedUnder(auctioneer.session, auctionId)).subCategories).toHaveLength(3);
});

test('once published, what the auction is listed under is only shown', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const published = await seed.auction('PUBLISHED');
  await browseAs(auctioneer.session);

  await openSetup(page, published.id, 1);

  const listedUnder = page.getByRole('list', { name: 'Sub-categories of this auction' });
  await expect(listedUnder.getByRole('listitem')).toHaveCount(1);
  await expect(subCategories(page)).toHaveCount(0);
  await expect(categories(page)).toHaveCount(0);
  // Nothing of a published auction can be started over: the unit type's note no longer says how.
  await expect(page.getByRole('radio', { name: /^Single Item/ })).toBeDisabled();
  await expect(
    page.getByText(/The unit type is chosen when the auction is created\./),
  ).toBeVisible();
  await expect(page.getByText(/delete this draft/)).toHaveCount(0);
});

test('a sub-category the master data no longer has is refused in the backend’s sentence, and can be taken out', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const services = await ensureFilingCategory(seededAdministrator, SERVICES);
  const phones = await seedListingWithStock(seededAdministrator, 'Phones to file', 2);
  // A sub-category of this run alone, to be deleted while the form still holds it.
  const passing = `Passing ${uniqueName('lot')}`;
  const { data: made } = await seededAdministrator.api.POST(
    '/api/v1/master/categories/{id}/sub-categories',
    { params: { path: { id: services.id } }, body: { name: passing, icon: 'FaBox' } },
  );
  const passingId = made?.id ?? '';
  expect(passingId).not.toBe('');
  await browseAs(auctioneer.session);

  await startNewAuction(page, `Filed ${uniqueName('auction')}`);
  await pickListing(page, phones.name);
  await page.locator('#openingPrice').fill('45000');
  await chooseCategory(page, SERVICES.name);
  await chooseSubCategory(page, passing);
  await expect(page.getByText('2 of 15 chosen.')).toBeVisible();

  // An administrator deletes it before the auction is saved.
  const removal = await seededAdministrator.api.DELETE('/api/v1/master/sub-categories/{id}', {
    params: { path: { id: passingId } },
  });
  expect(removal.response.status).toBe(200);

  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText(
      `Sub-category ${passingId} does not exist. Choose a sub-category from the list and try again`,
    ),
  ).toBeVisible();
  await expect(subCategories(page)).toBeFocused();
  // The sentence names an id; the row says which of the chosen it is.
  await expect(
    page.getByText(`No longer in the catalogue: ${passing}. Take it out to save.`),
  ).toBeVisible();

  // It is still shown, so it can be taken out; without it the auction is created.
  await subCategories(page)
    .getByRole('button', { name: `Remove ${passing}` })
    .click();
  await expect(page.getByText('1 of 15 chosen.')).toBeVisible();
  const auctionId = await saveNewAuction(page);
  expect((await filedUnder(auctioneer.session, auctionId)).subCategories).toHaveLength(1);
});
