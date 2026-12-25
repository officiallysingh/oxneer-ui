/**
 * What an auction is listed under: 1 to 15 sub-categories, chosen in two steps, categories first
 * and then sub-categories among theirs. Only the sub-categories' ids are sent; the auction's
 * categories follow from them, and the auction keeps a copy of the names as they were when it
 * was saved (setup.md, "Create", "Master: categories and sub-categories").
 */
import type { Auction, SubCategoryOption } from '@oxneer/api';

import type { PickedSubCategory, SelectedListing } from './types';

export type { PickedSubCategory } from './types';

export const MAX_SUB_CATEGORIES = 15;

/** A category of the master data with the sub-categories it holds. */
export interface CategoryChoice {
  id: string;
  name: string;
  subCategories: { id: string; name: string }[];
}

/** One line of a list to choose from. */
export interface ChoiceOption {
  value: string;
  label: string;
  sublabel?: string;
}

const byName = (one: { name: string }, other: { name: string }) =>
  one.name.localeCompare(other.name);

/** The master data's sub-categories as categories with theirs, both by name. */
export function categoryChoicesOf(options: readonly SubCategoryOption[]): CategoryChoice[] {
  const categories = new Map<string, CategoryChoice>();
  for (const option of options) {
    const category = option.category;
    if (!option.id || !category?.id) continue;
    const known = categories.get(category.id) ?? {
      id: category.id,
      name: category.name ?? '',
      subCategories: [],
    };
    known.subCategories.push({ id: option.id, name: option.name ?? '' });
    categories.set(category.id, known);
  }
  return [...categories.values()]
    .map((category) => ({ ...category, subCategories: [...category.subCategories].sort(byName) }))
    .sort(byName);
}

/** What a saved auction is listed under, in the names the auction holds. */
export function subCategoriesOf(
  auction: Pick<Auction, 'categories' | 'subCategories'>,
): PickedSubCategory[] {
  const categoryNames = new Map(
    (auction.categories ?? []).map((category) => [category.id, category.name ?? '']),
  );
  return (auction.subCategories ?? []).flatMap((subCategory) => {
    const categoryId = subCategory.category?.id;
    if (!subCategory.id || !categoryId) return [];
    return {
      id: subCategory.id,
      name: subCategory.name ?? '',
      categoryId,
      categoryName: categoryNames.get(categoryId) ?? '',
    };
  });
}

/** The categories of what is chosen, each once. */
export function categoryIdsOf(picked: readonly PickedSubCategory[]): string[] {
  return [...new Set(picked.map((one) => one.categoryId))];
}

/** The ids as a request sends them. In a fixed order: choosing in another order is no change. */
export function subCategoryIdsOf(picked: readonly PickedSubCategory[]): string[] {
  return picked.map((one) => one.id).sort();
}

/**
 * The categories to choose from: the master data's, and after them those the auction holds that
 * the master data no longer has, so that what is chosen is always shown.
 */
export function categoryOptionsOf(
  categories: readonly CategoryChoice[],
  picked: readonly PickedSubCategory[],
): ChoiceOption[] {
  const known = new Set(categories.map((category) => category.id));
  const held = new Map(
    picked
      .filter((one) => !known.has(one.categoryId))
      .map((one) => [one.categoryId, one.categoryName]),
  );
  return [
    ...categories.map((category) => ({ value: category.id, label: category.name })),
    ...[...held].map(([id, name]) => ({ value: id, label: name })),
  ];
}

/**
 * The sub-categories of the chosen categories, each said with its category. One the auction is
 * listed under keeps the name it was saved with, and stays in the list when the master data no
 * longer has it, so it can be taken out.
 */
export function subCategoryOptionsOf(
  categories: readonly CategoryChoice[],
  chosenCategoryIds: readonly string[],
  picked: readonly PickedSubCategory[],
): ChoiceOption[] {
  const heldNames = new Map(picked.map((one) => [one.id, one.name]));
  const offered = categories
    .filter((category) => chosenCategoryIds.includes(category.id))
    .flatMap((category) =>
      category.subCategories.map((subCategory) => ({
        value: subCategory.id,
        label: heldNames.get(subCategory.id) ?? subCategory.name,
        sublabel: category.name,
      })),
    );
  const offeredIds = new Set(offered.map((one) => one.value));
  const gone = picked
    .filter((one) => !offeredIds.has(one.id) && chosenCategoryIds.includes(one.categoryId))
    .map((one) => ({ value: one.id, label: one.name, sublabel: one.categoryName }));
  return [...offered, ...gone];
}

/**
 * The chosen sub-categories the master data no longer has. A save with one of them is refused,
 * in a sentence that names it by its id alone: the screen says which it is by name. While the
 * master data is not read, none counts as gone.
 */
export function noLongerOffered(
  categories: readonly CategoryChoice[],
  picked: readonly PickedSubCategory[],
): PickedSubCategory[] {
  if (categories.length === 0) return [];
  const offered = new Set(
    categories.flatMap((category) => category.subCategories.map((subCategory) => subCategory.id)),
  );
  return picked.filter((one) => !offered.has(one.id));
}

/** The chosen ids as sub-categories. One that was chosen before keeps the names it had. */
export function pickedOf(
  ids: readonly string[],
  categories: readonly CategoryChoice[],
  before: readonly PickedSubCategory[],
): PickedSubCategory[] {
  const fromMaster = new Map(
    categories.flatMap((category) =>
      category.subCategories.map(
        (subCategory) =>
          [
            subCategory.id,
            { ...subCategory, categoryId: category.id, categoryName: category.name },
          ] as const,
      ),
    ),
  );
  return ids.flatMap((id) => before.find((one) => one.id === id) ?? fromMaster.get(id) ?? []);
}

/** What stays chosen once the chosen categories are these. */
export function withinCategories(
  picked: readonly PickedSubCategory[],
  chosenCategoryIds: readonly string[],
): PickedSubCategory[] {
  return picked.filter((one) => chosenCategoryIds.includes(one.categoryId));
}

/**
 * A new auction starts out listed under the sub-categories of its listings: a listing that was
 * just picked adds its own. One that was in the unit before adds nothing, so a sub-category the
 * person took out stays out.
 */
export function withSubCategoriesOfNewListings(
  picked: readonly PickedSubCategory[],
  before: readonly SelectedListing[],
  after: readonly SelectedListing[],
): PickedSubCategory[] {
  const result = [...picked];
  for (const item of after) {
    const subCategory = item.subCategory;
    const wasThere = before.some((earlier) => earlier.id === item.id);
    const isChosen = result.some((one) => one.id === subCategory?.id);
    if (!subCategory || wasThere || isChosen || result.length >= MAX_SUB_CATEGORIES) continue;
    result.push(subCategory);
  }
  return result;
}

/** Why what is chosen can't be saved, or nothing when it can. */
export function subCategoriesProblem(picked: readonly PickedSubCategory[]): string | undefined {
  if (picked.length === 0) {
    return 'Choose at least one sub-category for the auction to be listed under.';
  }
  // The backend's own sentence for more than it takes.
  if (picked.length > MAX_SUB_CATEGORIES)
    return 'An auction is listed under 1 to 15 sub categories';
  return undefined;
}
