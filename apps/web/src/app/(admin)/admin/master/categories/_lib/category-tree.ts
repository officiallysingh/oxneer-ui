/** The categories with their sub-categories, as the Categories screen shows and searches them. */
import {
  categoryTree,
  type CategoryRow,
  type SubCategoryRow,
} from '@/components/common/category-tree';

export { categoryTree, type CategoryRow, type SubCategoryRow };

const has = (name: string, typed: string) => name.toLowerCase().includes(typed);

/**
 * What a search for a name shows. A category whose own name matches keeps all its
 * sub-categories; any other keeps the sub-categories that match, and is left out without one.
 */
export function searchedTree(tree: readonly CategoryRow[], query: string): CategoryRow[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [...tree];

  return tree.flatMap((category) => {
    if (has(category.name, typed)) return [category];
    const matching = category.subCategories.filter((subCategory) => has(subCategory.name, typed));
    return matching.length > 0 ? [{ ...category, subCategories: matching }] : [];
  });
}

/** Whether the search found the category by a sub-category: its card is opened then. */
export function isFoundBySubCategory(category: CategoryRow, query: string): boolean {
  const typed = query.trim().toLowerCase();
  if (!typed) return false;
  return category.subCategories.some((subCategory) => has(subCategory.name, typed));
}

export function countSubCategories(tree: readonly CategoryRow[]): number {
  return tree.reduce((count, category) => count + category.subCategories.length, 0);
}

/** What a form of this feature works on, as its page's address names it. */
export type CategoryFormRoute =
  | { kind: 'newCategory' }
  | { kind: 'category'; id: string }
  | { kind: 'newSubCategory'; categoryId: string }
  | { kind: 'subCategory'; categoryId: string; id: string };

/** The same, with the records the address names read from the tree. */
export type CategoryFormTarget =
  | { kind: 'newCategory' }
  | { kind: 'category'; saved: CategoryRow }
  | { kind: 'newSubCategory'; parent: CategoryRow }
  | { kind: 'subCategory'; parent: CategoryRow; saved: SubCategoryRow };

/** Null when the address names a category or a sub-category that is not there (any more). */
export function targetOf(
  route: CategoryFormRoute,
  tree: readonly CategoryRow[],
): CategoryFormTarget | null {
  if (route.kind === 'newCategory') return route;

  const categoryId = route.kind === 'category' ? route.id : route.categoryId;
  const category = tree.find((candidate) => candidate.id === categoryId);
  if (!category) return null;
  if (route.kind === 'category') return { kind: 'category', saved: category };
  if (route.kind === 'newSubCategory') return { kind: 'newSubCategory', parent: category };

  const subCategory = category.subCategories.find((candidate) => candidate.id === route.id);
  return subCategory ? { kind: 'subCategory', parent: category, saved: subCategory } : null;
}
