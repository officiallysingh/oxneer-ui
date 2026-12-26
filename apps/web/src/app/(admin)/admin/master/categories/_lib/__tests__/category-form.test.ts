import {
  categoryRules,
  changeOf,
  creationOf,
  formValuesOf,
  nounOf,
  takenNames,
  type CategoryFormValues,
} from '../category-form';
import type { CategoryFormTarget, CategoryRow } from '../category-tree';

const LAPTOPS = { id: 's1', name: 'Laptops', icon: '💻', categoryId: 'c1' };
const MOBILE = { id: 's2', name: 'Mobile', icon: '', categoryId: 'c1' };
const CARS = { id: 's3', name: 'Cars', icon: '', categoryId: 'c2' };
const ELECTRONICS: CategoryRow = {
  id: 'c1',
  name: 'Electronics',
  icon: 'FaKeyboard',
  subCategories: [LAPTOPS, MOBILE],
};
const VEHICLES: CategoryRow = { id: 'c2', name: 'Vehicles', icon: '', subCategories: [CARS] };
const TREE = [ELECTRONICS, VEHICLES];

const NEW_CATEGORY: CategoryFormTarget = { kind: 'newCategory' };
const EDIT_ELECTRONICS: CategoryFormTarget = { kind: 'category', saved: ELECTRONICS };
const EDIT_VEHICLES: CategoryFormTarget = { kind: 'category', saved: VEHICLES };
const NEW_SUB: CategoryFormTarget = { kind: 'newSubCategory', parent: VEHICLES };
const EDIT_LAPTOPS: CategoryFormTarget = {
  kind: 'subCategory',
  parent: ELECTRONICS,
  saved: LAPTOPS,
};

const firstMessages = (target: CategoryFormTarget, values: Partial<CategoryFormValues>) => {
  const read = categoryRules(target, TREE).safeParse({ ...formValuesOf(target), ...values });
  if (read.success) return {};
  const messages: Record<string, string> = {};
  for (const issue of read.error.issues) messages[String(issue.path[0])] ??= issue.message;
  return messages;
};

describe('the values a form starts with', () => {
  test('a new category starts empty, a new sub-category under its category', () => {
    expect(formValuesOf(NEW_CATEGORY)).toEqual({ name: '', icon: '', categoryId: '' });
    expect(formValuesOf(NEW_SUB)).toEqual({ name: '', icon: '', categoryId: 'c2' });
  });

  test('an edit starts with what is saved', () => {
    expect(formValuesOf(EDIT_ELECTRONICS)).toEqual({
      name: 'Electronics',
      icon: 'FaKeyboard',
      categoryId: '',
    });
    expect(formValuesOf(EDIT_LAPTOPS)).toEqual({ name: 'Laptops', icon: '💻', categoryId: 'c1' });
    expect(nounOf(EDIT_LAPTOPS)).toBe('sub-category');
    expect(nounOf(EDIT_ELECTRONICS)).toBe('category');
  });
});

describe('the name', () => {
  test('is required, and of two to a hundred characters', () => {
    expect(firstMessages(NEW_CATEGORY, { name: '  ' }).name).toBe('Name is required');
    expect(firstMessages(NEW_CATEGORY, { name: 'x' }).name).toBe(
      'Name needs at least 2 characters',
    );
    expect(firstMessages(NEW_CATEGORY, { name: 'x'.repeat(101) }).name).toBe(
      'Name can have at most 100 characters',
    );
    expect(firstMessages(NEW_CATEGORY, { name: 'TV' })).toEqual({});
  });

  test('of another category is refused, whatever the case; a category may be called as a sub-category is', () => {
    expect(firstMessages(NEW_CATEGORY, { name: ' vehicles ' }).name).toBe(
      'Another category has this name',
    );
    expect(firstMessages(NEW_CATEGORY, { name: 'Laptops' })).toEqual({});
  });

  test('of a sub-category is unique across all categories', () => {
    expect(firstMessages(NEW_SUB, { name: 'MOBILE' }).name).toBe(
      'Another sub-category has this name',
    );
    expect(takenNames(NEW_SUB, TREE)).toEqual(['laptops', 'mobile', 'cars']);
  });

  test('a record keeps its own name', () => {
    expect(firstMessages(EDIT_ELECTRONICS, {})).toEqual({});
    expect(firstMessages(EDIT_LAPTOPS, { name: 'laptops' })).toEqual({});
    expect(takenNames(EDIT_ELECTRONICS, TREE)).toEqual(['vehicles']);
  });
});

describe('the icon', () => {
  test('is optional on a record that has none', () => {
    expect(firstMessages(NEW_CATEGORY, { name: 'Furniture', icon: '' })).toEqual({});
    expect(firstMessages(EDIT_VEHICLES, { icon: '' })).toEqual({});
  });

  test('can be replaced and not removed: the backend has no way to take one away', () => {
    expect(firstMessages(EDIT_ELECTRONICS, { icon: '' }).icon).toBe(
      'An icon can be replaced, not removed',
    );
    expect(firstMessages(EDIT_ELECTRONICS, { icon: 'FaBox' })).toEqual({});
  });

  test('of one character is refused, as the backend refuses it', () => {
    expect('⌚'.length).toBe(1);
    expect(firstMessages(NEW_CATEGORY, { name: 'Watches', icon: '⌚' }).icon).toBe(
      'This icon can’t be saved. Pick another.',
    );
    expect(firstMessages(NEW_CATEGORY, { name: 'Laptops', icon: '💻' })).toEqual({});
  });
});

describe('the requests', () => {
  test('a creation sends the name, and the icon only when one was picked', () => {
    expect(creationOf({ name: 'Furniture', icon: '', categoryId: '' })).toEqual({
      name: 'Furniture',
    });
    expect(creationOf({ name: 'Furniture', icon: 'FaBox', categoryId: 'c1' })).toEqual({
      name: 'Furniture',
      icon: 'FaBox',
    });
  });

  test('a change sends only what differs from the saved record', () => {
    const saved = formValuesOf(EDIT_LAPTOPS);

    expect(changeOf(saved, saved)).toEqual({});
    expect(changeOf({ ...saved, name: 'Notebooks' }, saved)).toEqual({ name: 'Notebooks' });
    expect(changeOf({ ...saved, icon: 'FaBox', categoryId: 'c2' }, saved)).toEqual({
      icon: 'FaBox',
      categoryId: 'c2',
    });
  });
});
