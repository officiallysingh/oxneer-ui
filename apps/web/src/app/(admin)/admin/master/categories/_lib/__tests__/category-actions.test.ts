import { P, type Permission, type Viewer } from '@/lib/permissions';

import {
  categoryActions,
  categoryHref,
  deleteCategoryWarning,
  deleteSubCategoryWarning,
  isOffered,
  mayAddCategory,
  subCategoryActions,
} from '../category-actions';
import type { CategoryRow } from '../category-tree';

const viewerHolding = (held: Permission[]): Viewer => ({
  username: 'someone',
  can: (permission) => held.includes(permission),
  canAny: (permissions) => permissions.some((permission) => held.includes(permission)),
  canGiveAccess: false,
});

const namesOf = (states: { action: string }[]) => states.map((state) => state.action);

describe('what a viewer may do', () => {
  test('a reader, such as an auctioneer, gets no action at all', () => {
    const reader = viewerHolding([P.categories.read]);

    expect(mayAddCategory(reader)).toBe(false);
    expect(categoryActions(reader)).toEqual([]);
    expect(subCategoryActions(reader)).toEqual([]);
  });

  test('each permission gives its own action, for both levels', () => {
    expect(namesOf(categoryActions(viewerHolding([P.categories.create])))).toEqual([
      'addSubCategory',
    ]);
    expect(namesOf(categoryActions(viewerHolding([P.categories.update])))).toEqual(['edit']);
    expect(namesOf(subCategoryActions(viewerHolding([P.categories.delete])))).toEqual(['delete']);
    expect(mayAddCategory(viewerHolding([P.categories.create]))).toBe(true);
  });

  test('who holds all three gets everything, in one order', () => {
    const editor = viewerHolding([P.categories.create, P.categories.update, P.categories.delete]);

    expect(namesOf(categoryActions(editor))).toEqual(['addSubCategory', 'edit', 'delete']);
    expect(namesOf(subCategoryActions(editor))).toEqual(['edit', 'delete']);
    expect(isOffered(categoryActions(editor), 'delete')).toBe(true);
  });
});

describe('what a delete is confirmed with', () => {
  const category = (subCategories: number): CategoryRow => ({
    id: 'c1',
    name: 'Electronics',
    icon: '',
    subCategories: Array.from({ length: subCategories }, (_, index) => ({
      id: `s${index}`,
      name: `Sub ${index}`,
      icon: '',
      categoryId: 'c1',
    })),
  });

  test('a category says how many sub-categories go with it', () => {
    expect(deleteCategoryWarning(category(0))).toBe(
      'Electronics is deleted for good. Listings and auctions that use it keep the name they were saved with.',
    );
    expect(deleteCategoryWarning(category(1))).toContain('Its sub-category is deleted with it.');
    expect(deleteCategoryWarning(category(17))).toContain(
      'Its 17 sub-categories are deleted with it.',
    );
  });

  test('a sub-category says what happens to what uses it', () => {
    expect(deleteSubCategoryWarning(category(1).subCategories[0]!)).toBe(
      'Sub 0 is deleted for good. Listings and auctions that use it keep the name they were saved with.',
    );
  });
});

test('the pages of the forms', () => {
  expect(categoryHref.edit({ id: 'c1' })).toBe('/admin/master/categories/c1/edit');
  expect(categoryHref.newSubCategory({ id: 'c1' })).toBe(
    '/admin/master/categories/c1/subcategories/new',
  );
  expect(categoryHref.editSubCategory({ id: 's1', categoryId: 'c1' })).toBe(
    '/admin/master/categories/c1/subcategories/s1/edit',
  );
});
