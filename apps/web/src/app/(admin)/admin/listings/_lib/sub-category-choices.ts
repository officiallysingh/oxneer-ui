/** The sub-categories a listing can be filed under, as the form's two lists offer them. */
import type { SubCategoryOption } from '@oxneer/api';
import type { ComboboxOption } from '@oxneer/ui';

/** A sub-category with the category it belongs to. */
export interface SubCategoryChoice {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
}

/** The value of the category list while it narrows nothing. */
export const EVERY_CATEGORY = '';

const byName = (one: { name: string }, other: { name: string }) =>
  one.name.localeCompare(other.name, 'en', { sensitivity: 'base' });

/** The sub-categories of the master data that say which category they belong to, by name. */
export function choicesOf(subCategories: readonly SubCategoryOption[]): SubCategoryChoice[] {
  return subCategories
    .flatMap((subCategory) => {
      const category = subCategory.category;
      if (!subCategory.id || !category?.id) return [];
      return [
        {
          id: subCategory.id,
          name: subCategory.name ?? '',
          categoryId: category.id,
          categoryName: category.name ?? '',
        },
      ];
    })
    .sort(byName);
}

/**
 * The choices with the listing's own sub-category among them, also when the master data no
 * longer has it: what is saved is always shown.
 */
export function withSaved(
  choices: readonly SubCategoryChoice[],
  saved: SubCategoryChoice | null,
): SubCategoryChoice[] {
  if (!saved || choices.some((choice) => choice.id === saved.id)) return [...choices];
  return [...choices, saved].sort(byName);
}

/** "Every category", then the categories that have a sub-category, by name. */
export function categoryOptionsOf(choices: readonly SubCategoryChoice[]): ComboboxOption[] {
  const names = new Map(choices.map((choice) => [choice.categoryId, choice.categoryName]));
  const categories = [...names].map(([id, name]) => ({ id, name })).sort(byName);
  return [
    { value: EVERY_CATEGORY, label: 'Every category' },
    ...categories.map((category) => ({ value: category.id, label: category.name })),
  ];
}

/**
 * The sub-categories of one category, or all of them, each then with its category under its
 * name, since two categories may each have an "Other".
 */
export function subCategoryOptionsOf(
  choices: readonly SubCategoryChoice[],
  categoryId: string,
): ComboboxOption[] {
  if (categoryId === EVERY_CATEGORY) {
    return choices.map((choice) => ({
      value: choice.id,
      label: choice.name,
      description: choice.categoryName,
    }));
  }
  return choices
    .filter((choice) => choice.categoryId === categoryId)
    .map((choice) => ({ value: choice.id, label: choice.name }));
}

/** The category of a sub-category, or "every category" when it is not among the choices. */
export function categoryIdOf(choices: readonly SubCategoryChoice[], subCategoryId: string): string {
  return choices.find((choice) => choice.id === subCategoryId)?.categoryId ?? EVERY_CATEGORY;
}

/** Whether a sub-category belongs to the category the list is narrowed to. */
export function isWithin(
  choices: readonly SubCategoryChoice[],
  subCategoryId: string,
  categoryId: string,
): boolean {
  return categoryId === EVERY_CATEGORY || categoryIdOf(choices, subCategoryId) === categoryId;
}
