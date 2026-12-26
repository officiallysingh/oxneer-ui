import type { Category, SubCategoryOption } from '@oxneer/api';

import {
  categoryTree,
  countSubCategories,
  isFoundBySubCategory,
  searchedTree,
  targetOf,
} from '../category-tree';

const ELECTRONICS: Category = { id: 'c1', name: 'Electronics', icon: 'FaKeyboard' };
const VEHICLES: Category = { id: 'c2', name: 'Vehicles' };
const sub = (id: string, name: string, category: Category | null): SubCategoryOption => ({
  id,
  name,
  category,
});

const TREE = categoryTree(
  [ELECTRONICS, VEHICLES],
  [
    sub('s1', 'Laptops', ELECTRONICS),
    sub('s2', 'Mobile', ELECTRONICS),
    sub('s3', 'Cars', VEHICLES),
  ],
);

describe('the categories with their sub-categories', () => {
  test('each category holds its own, in the order they were read', () => {
    expect(
      TREE.map((category) => [category.name, category.subCategories.map((s) => s.name)]),
    ).toEqual([
      ['Electronics', ['Laptops', 'Mobile']],
      ['Vehicles', ['Cars']],
    ]);
    expect(TREE[0]?.subCategories[0]).toEqual({
      id: 's1',
      name: 'Laptops',
      icon: '',
      categoryId: 'c1',
    });
    expect(countSubCategories(TREE)).toBe(3);
  });

  test('a category without an icon has an empty one, and one without sub-categories an empty list', () => {
    const [category] = categoryTree([VEHICLES], []);

    expect(category).toEqual({ id: 'c2', name: 'Vehicles', icon: '', subCategories: [] });
  });

  test('a sub-category of a category that is not in the list is left out', () => {
    const deleted: Category = { id: 'gone', name: 'Deleted between the two reads' };

    const tree = categoryTree([VEHICLES], [sub('s9', 'Orphan', deleted), sub('s8', 'None', null)]);

    expect(countSubCategories(tree)).toBe(0);
  });
});

describe('a search', () => {
  test('without anything typed shows everything', () => {
    expect(searchedTree(TREE, '  ')).toEqual(TREE);
  });

  test('a category found by its name keeps all its sub-categories', () => {
    const [found] = searchedTree(TREE, 'electro');

    expect(found?.subCategories.map((s) => s.name)).toEqual(['Laptops', 'Mobile']);
    expect(isFoundBySubCategory(TREE[0]!, 'electro')).toBe(false);
  });

  test('a category found by a sub-category keeps the ones that match', () => {
    const found = searchedTree(TREE, 'MOB');

    expect(found.map((category) => category.name)).toEqual(['Electronics']);
    expect(found[0]?.subCategories.map((s) => s.name)).toEqual(['Mobile']);
    expect(isFoundBySubCategory(TREE[0]!, 'MOB')).toBe(true);
  });

  test('nothing found is an empty list', () => {
    expect(searchedTree(TREE, 'furniture')).toEqual([]);
  });
});

describe('what a form page works on', () => {
  test('a new category needs nothing read', () => {
    expect(targetOf({ kind: 'newCategory' }, [])).toEqual({ kind: 'newCategory' });
  });

  test('a category and a sub-category are found by the ids of the address', () => {
    expect(targetOf({ kind: 'category', id: 'c2' }, TREE)).toEqual({
      kind: 'category',
      saved: TREE[1],
    });
    expect(targetOf({ kind: 'newSubCategory', categoryId: 'c1' }, TREE)).toEqual({
      kind: 'newSubCategory',
      parent: TREE[0],
    });
    expect(targetOf({ kind: 'subCategory', categoryId: 'c1', id: 's2' }, TREE)).toEqual({
      kind: 'subCategory',
      parent: TREE[0],
      saved: TREE[0]?.subCategories[1],
    });
  });

  test('an id that is not there, or a sub-category under another category, is nothing', () => {
    expect(targetOf({ kind: 'category', id: 'gone' }, TREE)).toBeNull();
    expect(targetOf({ kind: 'newSubCategory', categoryId: 'gone' }, TREE)).toBeNull();
    expect(targetOf({ kind: 'subCategory', categoryId: 'c2', id: 's2' }, TREE)).toBeNull();
  });
});
