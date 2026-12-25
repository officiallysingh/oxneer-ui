/** @jest-environment node */
import type { Auction, SubCategoryOption } from '@oxneer/api';

import {
  MAX_SUB_CATEGORIES,
  categoryChoicesOf,
  categoryIdsOf,
  categoryOptionsOf,
  noLongerOffered,
  pickedOf,
  subCategoriesOf,
  subCategoriesProblem,
  subCategoryIdsOf,
  subCategoryOptionsOf,
  withSubCategoriesOfNewListings,
  withinCategories,
  type PickedSubCategory,
} from '../subCategories';
import type { SelectedListing } from '../types';

const option = (id: string, name: string, categoryId: string, categoryName: string) =>
  ({ id, name, icon: null, category: { id: categoryId, name: categoryName } }) as SubCategoryOption;

const MASTER = [
  option('s-tv', 'Televisions', 'c-el', 'Electronics'),
  option('s-mob', 'Mobiles', 'c-el', 'Electronics'),
  option('s-van', 'Vans', 'c-veh', 'Vehicles'),
  option('s-chair', 'Chairs', 'c-fur', 'Furniture'),
];
const CATEGORIES = categoryChoicesOf(MASTER);

const picked = (id: string, name: string, categoryId: string, categoryName: string) =>
  ({ id, name, categoryId, categoryName }) satisfies PickedSubCategory;
const MOBILES = picked('s-mob', 'Mobiles', 'c-el', 'Electronics');
const VANS = picked('s-van', 'Vans', 'c-veh', 'Vehicles');

describe('the categories to choose from', () => {
  test('are built from the sub-categories, each with its own, by name', () => {
    expect(CATEGORIES).toEqual([
      {
        id: 'c-el',
        name: 'Electronics',
        subCategories: [
          { id: 's-mob', name: 'Mobiles' },
          { id: 's-tv', name: 'Televisions' },
        ],
      },
      { id: 'c-fur', name: 'Furniture', subCategories: [{ id: 's-chair', name: 'Chairs' }] },
      { id: 'c-veh', name: 'Vehicles', subCategories: [{ id: 's-van', name: 'Vans' }] },
    ]);
  });

  test('a sub-category without an id or a category is left out', () => {
    const broken = [{ name: 'No id' }, { id: 's-x', name: 'No category' }] as SubCategoryOption[];

    expect(categoryChoicesOf(broken)).toEqual([]);
  });

  test('a category the auction holds and the master data no longer has stays offered', () => {
    const gone = picked('s-old', 'Pagers', 'c-old', 'Old things');

    expect(categoryOptionsOf(CATEGORIES, [gone]).map((one) => one.label)).toEqual([
      'Electronics',
      'Furniture',
      'Vehicles',
      'Old things',
    ]);
  });
});

describe('the sub-categories to choose from', () => {
  test('are those of the chosen categories, each said with its category', () => {
    expect(subCategoryOptionsOf(CATEGORIES, ['c-el', 'c-veh'], [])).toEqual([
      { value: 's-mob', label: 'Mobiles', sublabel: 'Electronics' },
      { value: 's-tv', label: 'Televisions', sublabel: 'Electronics' },
      { value: 's-van', label: 'Vans', sublabel: 'Vehicles' },
    ]);
  });

  test('no category chosen: none to choose', () => {
    expect(subCategoryOptionsOf(CATEGORIES, [], [])).toEqual([]);
  });

  test('one the auction holds keeps the name it was saved with', () => {
    const renamed = picked('s-mob', 'Mobile phones', 'c-el', 'Electronics');

    const options = subCategoryOptionsOf(CATEGORIES, ['c-el'], [renamed]);

    expect(options.find((one) => one.value === 's-mob')?.label).toBe('Mobile phones');
  });

  test('one the master data no longer has stays in the list, so it can be taken out', () => {
    const gone = picked('s-old', 'Pagers', 'c-el', 'Electronics');

    const options = subCategoryOptionsOf(CATEGORIES, ['c-el'], [gone]);

    expect(options.map((one) => one.label)).toEqual(['Mobiles', 'Televisions', 'Pagers']);
  });
});

describe('a chosen sub-category the master data no longer has', () => {
  const gone = picked('s-old', 'Pagers', 'c-el', 'Electronics');

  test('is told apart from those it still has', () => {
    expect(noLongerOffered(CATEGORIES, [MOBILES, gone])).toEqual([gone]);
    expect(noLongerOffered(CATEGORIES, [MOBILES, VANS])).toEqual([]);
  });

  test('while the master data is not read, none counts as gone', () => {
    expect(noLongerOffered([], [MOBILES, gone])).toEqual([]);
  });
});

describe('what was chosen', () => {
  test('ids become sub-categories with their names; one chosen before keeps its own', () => {
    const renamed = picked('s-mob', 'Mobile phones', 'c-el', 'Electronics');

    expect(pickedOf(['s-mob', 's-van'], CATEGORIES, [renamed])).toEqual([renamed, VANS]);
  });

  test('an id nobody knows is dropped', () => {
    expect(pickedOf(['s-nowhere'], CATEGORIES, [])).toEqual([]);
  });

  test('taking a category out takes its sub-categories out', () => {
    expect(withinCategories([MOBILES, VANS], ['c-veh'])).toEqual([VANS]);
  });

  test('the categories of what is chosen, each once', () => {
    const televisions = picked('s-tv', 'Televisions', 'c-el', 'Electronics');

    expect(categoryIdsOf([MOBILES, VANS, televisions])).toEqual(['c-el', 'c-veh']);
  });

  test('is sent as ids in a fixed order, so choosing in another order is no change', () => {
    expect(subCategoryIdsOf([VANS, MOBILES])).toEqual(subCategoryIdsOf([MOBILES, VANS]));
  });
});

describe('what a saved auction is listed under', () => {
  test('is read as the auction holds it, each sub-category with its category’s name', () => {
    const auction = {
      categories: [
        { id: 'c-el', name: 'Electronics', icon: null },
        { id: 'c-veh', name: 'Vehicles', icon: null },
      ],
      subCategories: [
        { id: 's-mob', name: 'Mobile phones', icon: null, category: { id: 'c-el' } },
        { id: 's-van', name: 'Vans', icon: null, category: { id: 'c-veh' } },
      ],
    } as unknown as Auction;

    expect(subCategoriesOf(auction)).toEqual([
      picked('s-mob', 'Mobile phones', 'c-el', 'Electronics'),
      VANS,
    ]);
  });

  test('an auction that says nothing is listed under nothing', () => {
    expect(subCategoriesOf({} as Auction)).toEqual([]);
  });
});

describe('a new auction starts with the sub-categories of its listings', () => {
  const listing = (id: string, subCategory?: PickedSubCategory): SelectedListing => ({
    id,
    name: id,
    quantity: '1',
    ...(subCategory ? { subCategory } : {}),
  });

  test('a listing that was just picked adds its own', () => {
    const after = [listing('phone', MOBILES)];

    expect(withSubCategoriesOfNewListings([], [], after)).toEqual([MOBILES]);
  });

  test('one that is chosen already is not added twice', () => {
    const after = [listing('phone', MOBILES), listing('another phone', MOBILES)];

    expect(withSubCategoriesOfNewListings([MOBILES], [after[0]!], after)).toEqual([MOBILES]);
  });

  test('a listing that was there before adds nothing: what the person took out stays out', () => {
    const items = [listing('phone', MOBILES)];

    expect(withSubCategoriesOfNewListings([], items, [{ ...items[0]!, quantity: '2' }])).toEqual(
      [],
    );
  });

  test('a listing read back from a saved unit carries none', () => {
    expect(withSubCategoriesOfNewListings([VANS], [], [listing('van')])).toEqual([VANS]);
  });

  test('nothing is added beyond fifteen', () => {
    const full = Array.from({ length: MAX_SUB_CATEGORIES }, (_, index) =>
      picked(`s-${index}`, `Lot ${index}`, 'c-el', 'Electronics'),
    );

    expect(withSubCategoriesOfNewListings(full, [], [listing('van', VANS)])).toEqual(full);
  });
});

describe('what the screen checks itself', () => {
  test('at least one', () => {
    expect(subCategoriesProblem([])).toBe(
      'Choose at least one sub-category for the auction to be listed under.',
    );
  });

  test('at most fifteen, in the backend’s words', () => {
    const sixteen = Array.from({ length: 16 }, (_, index) =>
      picked(`s-${index}`, `Lot ${index}`, 'c-el', 'Electronics'),
    );

    expect(subCategoriesProblem(sixteen)).toBe('An auction is listed under 1 to 15 sub categories');
    expect(subCategoriesProblem(sixteen.slice(0, 15))).toBeUndefined();
  });
});
