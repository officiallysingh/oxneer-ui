import type { AuctionListing, AuctionUnit } from '@oxneer/api';

import { initialWizardState, type BasicsState } from '../types';
import {
  mostOf,
  pickedListingOf,
  quantityHeldOf,
  quantityOf,
  unitBasicsOf,
  unitOf,
  unitProblems,
} from '../unit';

const single: BasicsState = {
  ...initialWizardState.basics,
  unitType: 'SINGLE_UNIT',
  unitName: 'Two phones',
  openingPrice: '45000.5',
  items: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
};
const bundle: BasicsState = {
  ...single,
  unitType: 'BUNDLE',
  unitName: 'Phone and covers',
  items: [
    { id: 'listing-1', name: 'iPhone X', quantity: '1' },
    { id: 'listing-2', name: 'Phone cover', description: 'Black', quantity: '2' },
  ],
};

// As the backend answers them (answers/auction-unit-single-200.json, auction-unit-bundle-200.json).
const savedSingle = {
  id: 'unit-1',
  type: { SINGLE_UNIT: 'Single Item (Atomic)' },
  name: 'Two phones',
  item: { id: 'listing-1', name: 'iPhone X', description: null, quantity: 2 },
  openingPrice: 45000.5,
} as AuctionUnit;
const savedBundle = {
  id: 'unit-2',
  type: { BUNDLE: 'Bundle of identical or different items (Atomic)' },
  name: 'Phone and covers',
  items: [
    { id: 'listing-1', name: 'iPhone X', description: null, quantity: 1 },
    { id: 'listing-2', name: 'Phone cover', description: 'Black', quantity: 2 },
  ],
  openingPrice: 90000,
} as AuctionUnit;

describe('the unit as it is sent', () => {
  test('a single unit: its one listing with the quantity, and no id', () => {
    expect(unitOf(single)).toEqual({
      type: 'SINGLE_UNIT',
      name: 'Two phones',
      item: { id: 'listing-1', name: 'iPhone X', quantity: 2 },
      openingPrice: 45000.5,
    });
  });

  test('a bundle: every listing, a description only where there is one', () => {
    expect(unitOf(bundle)).toEqual({
      type: 'BUNDLE',
      name: 'Phone and covers',
      items: [
        { id: 'listing-1', name: 'iPhone X', quantity: 1 },
        { id: 'listing-2', name: 'Phone cover', description: 'Black', quantity: 2 },
      ],
      openingPrice: 45000.5,
    });
  });

  test('no name typed: the first listing’s name', () => {
    expect(unitOf({ ...single, unitName: '  ' })?.name).toBe('iPhone X');
  });

  test('nothing to send without a listing or without a price', () => {
    expect(unitOf({ ...single, items: [] })).toBeNull();
    expect(unitOf({ ...single, openingPrice: '' })).toBeNull();
  });
});

describe('a saved unit in the form', () => {
  test('a single unit keeps its own name, not its listing’s', () => {
    expect(unitBasicsOf(savedSingle)).toEqual({
      unitType: 'SINGLE_UNIT',
      unitName: 'Two phones',
      items: [{ id: 'listing-1', name: 'iPhone X', quantity: '2' }],
      openingPrice: '45000.5',
    });
  });

  test('a bundle with its listings', () => {
    expect(unitBasicsOf(savedBundle)).toEqual({
      unitType: 'BUNDLE',
      unitName: 'Phone and covers',
      items: [
        { id: 'listing-1', name: 'iPhone X', quantity: '1' },
        { id: 'listing-2', name: 'Phone cover', description: 'Black', quantity: '2' },
      ],
      openingPrice: '90000',
    });
  });

  test('read and sent again, a unit is what it was', () => {
    const form = { ...initialWizardState.basics, ...unitBasicsOf(savedBundle) };

    expect(unitOf(form)).toEqual({
      type: 'BUNDLE',
      name: 'Phone and covers',
      items: [
        { id: 'listing-1', name: 'iPhone X', quantity: 1 },
        { id: 'listing-2', name: 'Phone cover', description: 'Black', quantity: 2 },
      ],
      openingPrice: 90000,
    });
  });

  test('an auction without a unit: an empty single unit', () => {
    expect(unitBasicsOf(null)).toEqual({
      unitType: 'SINGLE_UNIT',
      unitName: '',
      items: [],
      openingPrice: '',
    });
  });
});

describe('a listing picked for the unit', () => {
  const listing = {
    id: 'listing-1',
    name: 'iPhone X',
    description: 'iPhone X, described',
    category: { id: 'cat-1', name: 'Electronics' },
    subCategory: { id: 'sub-1', name: 'Mobile', category: { id: 'cat-1' } },
    quantity: { available: 5 },
  } as AuctionListing;

  test('one of it to begin with, with the sub-category the auction is filed under', () => {
    expect(pickedListingOf(listing)).toEqual({
      id: 'listing-1',
      name: 'iPhone X',
      description: 'iPhone X, described',
      quantity: '1',
      subCategory: {
        id: 'sub-1',
        name: 'Mobile',
        categoryId: 'cat-1',
        categoryName: 'Electronics',
      },
    });
  });

  test('a listing without an id or a name is none to pick', () => {
    expect(pickedListingOf({ ...listing, id: null })).toBeNull();
  });
});

describe('how many of a listing a unit can take', () => {
  test('what the saved unit holds of a listing, also when a bundle names it twice', () => {
    const twice = {
      ...savedBundle,
      items: [
        { id: 'listing-1', name: 'iPhone X', quantity: 1 },
        { id: 'listing-1', name: 'iPhone X', quantity: 2 },
      ],
    } as AuctionUnit;

    expect(quantityHeldOf(savedSingle, 'listing-1')).toBe(2);
    expect(quantityHeldOf(twice, 'listing-1')).toBe(3);
    expect(quantityHeldOf(savedSingle, 'listing-9')).toBe(0);
    expect(quantityHeldOf(null, 'listing-1')).toBe(0);
  });

  test('the free stock and what the unit holds already', () => {
    expect(mostOf(1, 2)).toBe(3);
    expect(mostOf(0, 3)).toBe(3);
  });

  test('unknown until the stock is read', () => {
    expect(mostOf(undefined, 2)).toBeUndefined();
  });

  test('a quantity that is no whole number counts as one', () => {
    expect(quantityOf({ quantity: '3' })).toBe(3);
    expect(quantityOf({ quantity: '' })).toBe(1);
    expect(quantityOf({ quantity: '0' })).toBe(1);
  });
});

describe('what the screen says of a unit before sending it', () => {
  test('a complete unit: nothing', () => {
    expect(unitProblems(single, true)).toEqual({});
    expect(unitProblems(bundle, true)).toEqual({});
  });

  test('a name is needed, of 3 to 255 characters', () => {
    expect(unitProblems({ ...single, unitName: '' }, true).unitName).toBe(
      'Name the unit bidders will see.',
    );
    expect(unitProblems({ ...single, unitName: '' }, false).unitName).toBe(
      'Name the unit suppliers will see.',
    );
    expect(unitProblems({ ...single, unitName: 'ab' }, true).unitName).toBe(
      'The unit name has 3 to 255 characters.',
    );
    expect(unitProblems({ ...single, unitName: 'a'.repeat(256) }, true).unitName).toBeDefined();
  });

  test('a listing is needed, and a single unit holds one', () => {
    expect(unitProblems({ ...single, items: [] }, true).items).toBe('Add at least one listing.');
    expect(unitProblems({ ...bundle, unitType: 'SINGLE_UNIT' }, true).items).toBe(
      'A single unit holds one listing.',
    );
  });

  test.each(['', '0', '-2', '1.5', 'two'])('the quantity "%s" is none', (quantity) => {
    const items = [{ id: 'listing-1', name: 'iPhone X', quantity }];

    expect(unitProblems({ ...single, items }, true).items).toBe(
      'A quantity is a whole number, at least 1.',
    );
  });

  test('a price above zero is needed, named as the direction names it', () => {
    expect(unitProblems({ ...single, openingPrice: '0' }, true).openingPrice).toBe(
      'Enter an opening price above zero.',
    );
    expect(unitProblems({ ...single, openingPrice: '' }, false).openingPrice).toBe(
      'Enter a starting price above zero.',
    );
  });

  test('the decimals and the stock are the backend’s to judge', () => {
    const lots = [{ id: 'listing-1', name: 'iPhone X', quantity: '9999' }];

    expect(unitProblems({ ...single, items: lots, openingPrice: '100.005' }, true)).toEqual({});
  });
});
