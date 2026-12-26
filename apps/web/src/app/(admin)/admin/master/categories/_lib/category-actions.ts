/** What the screen offers to do to a category and to a sub-category, by who is looking: the feature's table of actions. */
import { P, type ActionState, type Viewer } from '@/lib/permissions';

import type { CategoryRow, SubCategoryRow } from './category-tree';

export type CategoryAction = 'addSubCategory' | 'edit' | 'delete';
export type SubCategoryAction = 'edit' | 'delete';

export const CATEGORIES = '/admin/master/categories';

/** The pages of the forms. Each shows "no access" to who lacks the permission of its action. */
export const categoryHref = {
  new: `${CATEGORIES}/new`,
  edit: (category: Pick<CategoryRow, 'id'>) => `${CATEGORIES}/${category.id}/edit`,
  newSubCategory: (category: Pick<CategoryRow, 'id'>) =>
    `${CATEGORIES}/${category.id}/subcategories/new`,
  editSubCategory: (subCategory: Pick<SubCategoryRow, 'id' | 'categoryId'>) =>
    `${CATEGORIES}/${subCategory.categoryId}/subcategories/${subCategory.id}/edit`,
};

export function mayAddCategory(viewer: Viewer): boolean {
  return viewer.can(P.categories.create);
}

/** The actions to show on a category's card. A reader gets none. */
export function categoryActions(viewer: Viewer): ActionState<CategoryAction>[] {
  const actions: ActionState<CategoryAction>[] = [];
  if (viewer.can(P.categories.create)) actions.push({ action: 'addSubCategory', enabled: true });
  if (viewer.can(P.categories.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.categories.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

/** The actions to show beside a sub-category. */
export function subCategoryActions(viewer: Viewer): ActionState<SubCategoryAction>[] {
  const actions: ActionState<SubCategoryAction>[] = [];
  if (viewer.can(P.categories.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.categories.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

/** Whether a button shows for the action. */
export function isOffered<Action extends string>(
  actions: readonly ActionState<Action>[],
  action: Action,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}

/**
 * True of a rename and of a delete alike: a listing and an auction hold a copy of the names.
 * The backend deletes a category that is in use without a word (BF-50-05).
 */
export const KEEP_THEIR_NAME =
  'Listings and auctions that use it keep the name they were saved with.';

/** What the confirmation of a delete says: the backend deletes the sub-categories with their category. */
export function deleteCategoryWarning(category: CategoryRow): string {
  const count = category.subCategories.length;
  if (count === 0) return `${category.name} is deleted for good. ${KEEP_THEIR_NAME}`;
  const theirs = count === 1 ? 'Its sub-category is' : `Its ${count} sub-categories are`;
  return `${category.name} is deleted for good. ${theirs} deleted with it. Listings and auctions that use them keep the names they were saved with.`;
}

export function deleteSubCategoryWarning(subCategory: SubCategoryRow): string {
  return `${subCategory.name} is deleted for good. ${KEEP_THEIR_NAME}`;
}
