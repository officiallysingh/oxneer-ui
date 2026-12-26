/**
 * Categories and sub-categories, on the real backend: both levels are created, changed and
 * deleted, a name that is taken is refused before anything is sent, and who may only read
 * gets the list and nothing to change.
 *
 * Categories are everybody's: every lane's pickers show them. A test works on categories of its
 * own, with unique names, and deletes them when it ends.
 */
import {
  createCategory,
  createSubCategory,
  deleteCategory,
  isApiProblem,
  listCategories,
  listSubCategories,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { isWrite, refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const CATEGORIES = `${ROUTES.admin}/master/categories`;
/**
 * How every sub-category of these tests begins. The backend lists sub-categories by name, and
 * the seed of every lane files a new listing under the first of them, the seeded "Mobile"
 * (shared change 28). A sub-category named before it would take those listings while it is
 * there, and be deleted under them.
 */
const AFTER_THE_SEEDED = 'Track fifty';
const KEEP_THEIR_NAME = 'Listings and auctions that use it keep the name they were saved with.';

const name = (page: Page) => page.getByLabel(/^Name/);
const card = (page: Page, category: string) => page.getByRole('article', { name: category });

/** A category of this test, made through the API. `remove` takes it away again. */
async function newCategory(administrator: ApiSession, purpose: string) {
  const categoryName = uniqueName(purpose);
  const { id } = await createCategory(administrator.api, { name: categoryName });
  if (!id) throw new Error('The backend answered no id for the new category.');
  return { id, name: categoryName };
}

async function newSubCategory(administrator: ApiSession, categoryId: string, purpose: string) {
  const subCategoryName = uniqueName(purpose);
  const { id } = await createSubCategory(administrator.api, categoryId, { name: subCategoryName });
  if (!id) throw new Error('The backend answered no id for the new sub-category.');
  return { id, name: subCategoryName };
}

/** Deletes the categories a test made, with their sub-categories. One the test deleted itself is gone already. */
async function remove(administrator: ApiSession, names: string[]): Promise<void> {
  const known = await listCategories(administrator.api);
  for (const category of known.filter((candidate) => names.includes(candidate.name ?? ''))) {
    await deleteCategory(administrator.api, category.id ?? '').catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

async function savedCategory(administrator: ApiSession, categoryName: string) {
  const known = await listCategories(administrator.api);
  return known.find((candidate) => candidate.name === categoryName);
}

async function savedSubCategory(administrator: ApiSession, subCategoryName: string) {
  const known = await listSubCategories(administrator.api);
  return known.find((candidate) => candidate.name === subCategoryName);
}

/** The list with only what the search finds. */
async function search(page: Page, typed: string): Promise<void> {
  await page.goto(CATEGORIES);
  await page.getByLabel('Search categories').fill(typed);
}

async function confirmDelete(page: Page): Promise<Locator> {
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toBeVisible();
  return confirmation;
}

test('a category and a sub-category are added, changed, moved and deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const categoryName = uniqueName('Journey category');
  const renamedCategory = `${categoryName} renamed`;
  const subCategoryName = uniqueName(`${AFTER_THE_SEEDED} sub`);
  const renamedSubCategory = `${subCategoryName} renamed`;
  const other = await newCategory(seededAdministrator, 'Journey other category');
  await browseAs(seededAdministrator);

  try {
    // A category: a name is required, and one that is taken is refused before anything is sent.
    const created: string[] = [];
    page.on('request', (request) => {
      if (isWrite('POST', '/api/v1/master/categories')(request)) created.push(request.url());
    });
    await page.goto(CATEGORIES);
    await page.getByRole('link', { name: 'Add category' }).click();
    await expect(page.getByRole('heading', { name: 'Add category', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page.getByText('Name is required')).toBeVisible();
    await name(page).fill(other.name.toUpperCase());
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page.getByText('Another category has this name')).toBeVisible();
    // The star, first in the picker, is an emoji of one character: the backend does not take it.
    await name(page).fill(categoryName);
    await page.getByTitle('⭐').click();
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page.getByText('This icon can’t be saved. Pick another.')).toBeVisible();
    expect(created).toEqual([]);

    await page.getByTitle('🔥').click();
    await page.getByRole('button', { name: 'Add category' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    const category = await savedCategory(seededAdministrator, categoryName);
    expect(category).toMatchObject({ name: categoryName, icon: '🔥' });

    // A sub-category under it.
    await page.getByLabel('Search categories').fill(categoryName);
    await expect(card(page, categoryName)).toContainText('0 sub-categories');
    await page.getByRole('link', { name: `Add a sub-category to ${categoryName}` }).click();
    await expect(page.getByText(`Under ${categoryName}`)).toBeVisible();
    await name(page).fill(subCategoryName);
    await page.getByRole('button', { name: 'Add sub-category' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    expect((await savedSubCategory(seededAdministrator, subCategoryName))?.category?.id).toBe(
      category?.id,
    );

    // It is renamed and moved to the other category in one change.
    await page.getByLabel('Search categories').fill(subCategoryName);
    await expect(card(page, categoryName)).toContainText('1 sub-category');
    await page.getByRole('link', { name: `Edit ${subCategoryName}` }).click();
    await expect(page.getByText(`A sub-category of ${categoryName}`)).toBeVisible();
    await expect(page.getByText(KEEP_THEIR_NAME)).toBeVisible();
    await name(page).fill(renamedSubCategory);
    await page.getByLabel('Category').click();
    await page.getByRole('option', { name: other.name }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    const moved = await savedSubCategory(seededAdministrator, renamedSubCategory);
    expect(moved?.category?.id).toBe(other.id);

    // The category is renamed; its icon stays.
    await page.getByLabel('Search categories').fill(categoryName);
    await page.getByRole('link', { name: `Edit ${categoryName}` }).click();
    await expect(name(page)).toHaveValue(categoryName);
    await name(page).fill(renamedCategory);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
    expect(await savedCategory(seededAdministrator, renamedCategory)).toMatchObject({
      id: category?.id,
      icon: '🔥',
    });

    // The sub-category is deleted from the category it was moved to.
    await page.getByLabel('Search categories').fill(renamedSubCategory);
    await page.getByRole('button', { name: `Delete ${renamedSubCategory}` }).click();
    const subCategoryConfirmation = await confirmDelete(page);
    await expect(subCategoryConfirmation).toContainText(KEEP_THEIR_NAME);
    await subCategoryConfirmation.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(`${renamedSubCategory} deleted`)).toBeVisible();
    expect(await savedSubCategory(seededAdministrator, renamedSubCategory)).toBeUndefined();

    // The renamed category is deleted.
    await page.getByLabel('Search categories').fill(renamedCategory);
    await page.getByRole('button', { name: `Delete ${renamedCategory}` }).click();
    const confirmation = await confirmDelete(page);
    await expect(confirmation).toContainText(`${renamedCategory} is deleted for good.`);
    await confirmation.getByRole('button', { name: 'Delete' }).click();
    // The message first: while the confirmation closes, the page behind it is hidden from a reader.
    await expect(page.getByText(`${renamedCategory} deleted`)).toBeVisible();
    await expect(card(page, renamedCategory)).toHaveCount(0);
    expect(await savedCategory(seededAdministrator, renamedCategory)).toBeUndefined();
  } finally {
    await remove(seededAdministrator, [categoryName, renamedCategory, other.name]);
  }
});

test('a search finds a category by a sub-category and shows which; a category is deleted with its sub-categories', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const category = await newCategory(seededAdministrator, 'Journey found category');
  const first = await newSubCategory(
    seededAdministrator,
    category.id,
    `${AFTER_THE_SEEDED} found sub`,
  );
  const second = await newSubCategory(
    seededAdministrator,
    category.id,
    `${AFTER_THE_SEEDED} second sub`,
  );
  await browseAs(seededAdministrator);

  try {
    await search(page, first.name.toUpperCase());

    // Only the category of the sub-category is left, opened on what was found.
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(card(page, category.name)).toContainText(first.name);
    await expect(card(page, category.name)).not.toContainText(second.name);

    await page.getByLabel('Search categories').fill('no category is called this');
    await expect(page.getByText('Nothing matches “no category is called this”')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(card(page, category.name)).toContainText('2 sub-categories');

    // The confirmation says that the sub-categories go with their category, and they do.
    await page.getByRole('button', { name: `Delete ${category.name}` }).click();
    const confirmation = await confirmDelete(page);
    await expect(confirmation).toContainText('Its 2 sub-categories are deleted with it.');
    await confirmation.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(`${category.name} deleted`)).toBeVisible();
    await expect(card(page, category.name)).toHaveCount(0);
    expect(await savedCategory(seededAdministrator, category.name)).toBeUndefined();
    expect(await savedSubCategory(seededAdministrator, first.name)).toBeUndefined();
    expect(await savedSubCategory(seededAdministrator, second.name)).toBeUndefined();
  } finally {
    await remove(seededAdministrator, [category.name]);
  }
});

test('an auctioneer, who may only read categories, gets the list and no way to change it', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const category = await newCategory(seededAdministrator, 'Journey read category');
  const subCategory = await newSubCategory(
    seededAdministrator,
    category.id,
    `${AFTER_THE_SEEDED} read sub`,
  );
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const refusedToThePage = refusalsTo(page);

  try {
    await search(page, category.name);

    await expect(card(page, category.name)).toContainText('1 sub-category');
    await card(page, category.name).getByRole('button', { name: '1 sub-category' }).click();
    await expect(card(page, category.name)).toContainText(subCategory.name);
    await expect(page.getByRole('link', { name: 'Add category' })).toHaveCount(0);
    await expect(card(page, category.name).getByRole('link')).toHaveCount(0);
    await expect(card(page, category.name).getByRole('button')).toHaveCount(1);
    expect(refusedToThePage).toEqual([]);

    // The pages that only change something say that this person has no access to them.
    for (const formPage of [
      `${CATEGORIES}/new`,
      `${CATEGORIES}/${category.id}/edit`,
      `${CATEGORIES}/${category.id}/subcategories/new`,
      `${CATEGORIES}/${category.id}/subcategories/${subCategory.id}/edit`,
    ]) {
      await page.goto(formPage);
      await expect(page.getByText('You don’t have access to this page')).toBeVisible();
      await expect(name(page)).toHaveCount(0);
    }
  } finally {
    await remove(seededAdministrator, [category.name]);
  }
});

test('the address of a category that is gone says so', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);

  await page.goto(`${CATEGORIES}/000000000000000000000000/edit`);

  await expect(page.getByText('This is not there any more')).toBeVisible();
  await page.getByRole('link', { name: 'Back to categories' }).click();
  await expect(page).toHaveURL(new RegExp(`${CATEGORIES}$`));
});
