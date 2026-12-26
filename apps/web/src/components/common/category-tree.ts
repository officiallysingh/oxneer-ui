/** The categories with their sub-categories: built from the two lists the backend answers. */
import type { Category, SubCategoryOption } from '@oxneer/api';

export interface SubCategoryRow {
  id: string;
  name: string;
  /** The name of one of the app's icons, or an emoji; empty when it has none. */
  icon: string;
  categoryId: string;
}

export interface CategoryRow {
  id: string;
  name: string;
  icon: string;
  subCategories: SubCategoryRow[];
}

/**
 * Every category with its sub-categories, both in the backend's order (by name). A sub-category
 * whose category is not in the list is left out: the two lists are two reads, and a category
 * can be deleted between them.
 */
export function categoryTree(
  categories: readonly Category[],
  subCategories: readonly SubCategoryOption[],
): CategoryRow[] {
  const rows = new Map<string, CategoryRow>();
  for (const category of categories) {
    if (!category.id) continue;
    rows.set(category.id, {
      id: category.id,
      name: category.name ?? '',
      icon: category.icon ?? '',
      subCategories: [],
    });
  }
  for (const subCategory of subCategories) {
    const parent = rows.get(subCategory.category?.id ?? '');
    if (!parent || !subCategory.id) continue;
    parent.subCategories.push({
      id: subCategory.id,
      name: subCategory.name ?? '',
      icon: subCategory.icon ?? '',
      categoryId: parent.id,
    });
  }
  return [...rows.values()];
}
