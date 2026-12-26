import type { SubCategoryOption } from '@oxneer/api';

import {
  categoryIdOf,
  categoryOptionsOf,
  choicesOf,
  EVERY_CATEGORY,
  isWithin,
  subCategoryOptionsOf,
  withSaved,
} from '../sub-category-choices';

const ELECTRONICS = { id: 'c-el', name: 'Electronics' };
const VEHICLES = { id: 'c-ve', name: 'Vehicles' };

const MASTER = [
  { id: 's-other-ve', name: 'Other', category: VEHICLES },
  { id: 's-mobile', name: 'Mobile', category: ELECTRONICS },
  { id: 's-other-el', name: 'Other', category: ELECTRONICS },
  // Says no category: it cannot be offered in two steps.
  { id: 's-lost', name: 'Lost' },
] as SubCategoryOption[];

const choices = choicesOf(MASTER);

test('the choices are the sub-categories that name their category, by name', () => {
  expect(choices.map((choice) => choice.id)).toEqual(['s-mobile', 's-other-ve', 's-other-el']);
  expect(choices[0]).toEqual({
    id: 's-mobile',
    name: 'Mobile',
    categoryId: 'c-el',
    categoryName: 'Electronics',
  });
});

test('the categories are offered once each, by name, after "every category"', () => {
  expect(categoryOptionsOf(choices)).toEqual([
    { value: EVERY_CATEGORY, label: 'Every category' },
    { value: 'c-el', label: 'Electronics' },
    { value: 'c-ve', label: 'Vehicles' },
  ]);
});

test('within a category only its sub-categories are offered', () => {
  expect(subCategoryOptionsOf(choices, 'c-el')).toEqual([
    { value: 's-mobile', label: 'Mobile' },
    { value: 's-other-el', label: 'Other' },
  ]);
});

test('without a category every sub-category is offered with its category under it', () => {
  expect(subCategoryOptionsOf(choices, EVERY_CATEGORY)).toContainEqual({
    value: 's-other-ve',
    label: 'Other',
    description: 'Vehicles',
  });
});

test('a sub-category knows its category', () => {
  expect(categoryIdOf(choices, 's-mobile')).toBe('c-el');
  expect(categoryIdOf(choices, 'gone')).toBe(EVERY_CATEGORY);
  expect(isWithin(choices, 's-mobile', 'c-el')).toBe(true);
  expect(isWithin(choices, 's-mobile', 'c-ve')).toBe(false);
  expect(isWithin(choices, 's-mobile', EVERY_CATEGORY)).toBe(true);
});

test('the sub-category a listing is saved with is offered though the master data lost it', () => {
  const saved = { id: 's-gone', name: 'Gone', categoryId: 'c-ve', categoryName: 'Vehicles' };

  expect(withSaved(choices, saved).map((choice) => choice.id)).toContain('s-gone');
  expect(withSaved(choices, choices[0] ?? null)).toHaveLength(choices.length);
  expect(withSaved(choices, null)).toHaveLength(choices.length);
});
