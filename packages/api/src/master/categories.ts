/**
 * Categories and their sub-categories: what a listing and an auction are filed under. Everybody
 * reads them, also a visitor; creating, changing and deleting each need a permission.
 *
 * Nothing here has a version: the last change wins. A listing and an auction keep the names they
 * were saved with, so a rename and a delete do not reach them.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/** A category: its name and its icon. The sub-categories are a list of their own. */
export type Category = Schemas['CategoryVM'];
/** A name of 2 to 100 characters that no other category has, whatever the case; an icon of 2 to 255. */
export type CategoryCreation = Schemas['CategoryCreationRQ'];
/** Only what is sent is changed. An icon can be replaced and not taken away. */
export type CategoryChange = Schemas['CategoryUpdationRQ'];
/** A name no other sub-category has, in whatever category. */
export type SubCategoryCreation = Schemas['SubCategoryCreationRQ'];
/** `categoryId` moves the sub-category to another category. */
export type SubCategoryChange = Schemas['SubCategoryUpdationRQ'];

/** Every category, by name. The list is not paged and takes no search. */
export async function listCategories(api: Api): Promise<Category[]> {
  return dataOf(await api.GET('/api/v1/master/categories'));
}

/** A name another category has is a 409 `conflict` that names no field. */
export async function createCategory(api: Api, category: CategoryCreation): Promise<Written> {
  return written(await api.POST('/api/v1/master/categories', { body: category }));
}

export async function updateCategory(api: Api, id: string, change: CategoryChange): Promise<void> {
  await api.PATCH('/api/v1/master/categories/{id}', { params: { path: { id } }, body: change });
}

/** Deletes the category with all its sub-categories, also when listings or auctions use them. */
export async function deleteCategory(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/categories/{id}', { params: { path: { id } } });
}

/** The list of all sub-categories, each with its category, is `listSubCategories`. */
export async function createSubCategory(
  api: Api,
  categoryId: string,
  subCategory: SubCategoryCreation,
): Promise<Written> {
  const answer = await api.POST('/api/v1/master/categories/{id}/sub-categories', {
    params: { path: { id: categoryId } },
    body: subCategory,
  });
  return written(answer);
}

/** A `categoryId` that is no category is a 404 `category-not-found`. */
export async function updateSubCategory(
  api: Api,
  id: string,
  change: SubCategoryChange,
): Promise<void> {
  await api.PATCH('/api/v1/master/sub-categories/{id}', { params: { path: { id } }, body: change });
}

export async function deleteSubCategory(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/sub-categories/{id}', { params: { path: { id } } });
}
