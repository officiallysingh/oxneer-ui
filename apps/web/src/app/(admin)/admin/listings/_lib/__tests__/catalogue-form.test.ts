import { ApiProblem, type Listing, type PropertyDefinition } from '@oxneer/api';

import {
  catalogueChoicesOf,
  catalogueRules,
  catalogueToSend,
  catalogueValuesOf,
  NO_CATALOGUE,
  refusalAtTheValues,
  valuesForRevision,
  withoutErrorsOfChanged,
} from '../catalogue-form';

// A definition as the backend answers it: the data type with its label.
const TEXT = { STRING: 'Text' };
const BRAND: PropertyDefinition = { name: 'brand', label: 'Brand', dataType: TEXT };
const YEAR: PropertyDefinition = {
  name: 'year',
  label: 'Year',
  dataType: { INTEGER: 'Whole Number' },
};
const COLOUR: PropertyDefinition = {
  name: 'colour',
  label: 'Colour',
  dataType: TEXT,
  defaultValue: 'Black',
};

const listingWith = (catalogueValues: Listing['catalogueValues']) =>
  ({ catalogueValues }) as Listing;

describe('what the form is filled from', () => {
  test('a listing without catalogue values has no catalogue chosen', () => {
    expect(catalogueValuesOf(listingWith(null))).toEqual(NO_CATALOGUE);
  });

  test('a listing with values opens on the catalogue and the revision it was saved with', () => {
    const saved = { typeId: 'phones', revision: 2, values: { brand: 'Nokia' } };

    expect(catalogueValuesOf(listingWith(saved))).toEqual(saved);
  });
});

describe('the rules', () => {
  test('a catalogue has to be chosen', () => {
    const checked = catalogueRules.safeParse(NO_CATALOGUE);

    expect(checked.success).toBe(false);
    expect(checked.error?.issues[0]).toMatchObject({
      path: ['typeId'],
      message: 'Choose a catalogue',
    });
  });

  test('the values are the backend’s to judge', () => {
    const typed = { typeId: 'phones', revision: 1, values: { brand: '' } };

    expect(catalogueRules.safeParse(typed).success).toBe(true);
  });
});

describe('what is sent', () => {
  test('the values by name, without what was left empty and without what the revision does not have', () => {
    const typed = {
      typeId: 'phones',
      revision: 2,
      values: { brand: 'Nokia', year: '', gone: 'a field of an earlier revision' },
    };

    expect(catalogueToSend(typed, [BRAND, YEAR])).toEqual({
      typeId: 'phones',
      revision: 2,
      values: { brand: 'Nokia' },
    });
  });
});

describe('the values for another revision', () => {
  test('keep what was entered for the fields the revision still has, and start its new fields at their defaults', () => {
    const entered = { brand: 'Nokia', year: 2019, gone: 'x' };

    expect(valuesForRevision([BRAND, COLOUR], entered)).toEqual({
      brand: 'Nokia',
      colour: 'Black',
    });
  });

  test('a new catalogue starts at its defaults', () => {
    expect(valuesForRevision([BRAND, COLOUR], {})).toEqual({ colour: 'Black' });
  });
});

describe('the catalogues to choose from', () => {
  const listed = [
    { id: 'phones', name: 'Mobile Phones', latestRevision: 3, type: 'CATALOGUE' as const },
    { id: 'cars', name: 'Cars', latestRevision: null, type: 'CATALOGUE' as const },
  ];

  test('are the listed ones with their latest revision', () => {
    expect(catalogueChoicesOf(listed, null)).toEqual([
      { id: 'phones', name: 'Mobile Phones', latestRevision: 3, deleted: false },
      { id: 'cars', name: 'Cars', latestRevision: 1, deleted: false },
    ]);
  });

  test('the listing’s own catalogue stays a choice after it was deleted', () => {
    const held = { id: 'tablets', name: 'Tablets', latestRevision: 2 };

    expect(catalogueChoicesOf(listed, held)[0]).toEqual({
      id: 'tablets',
      name: 'Tablets',
      latestRevision: 2,
      deleted: true,
    });
  });

  test('a held catalogue that is listed is not offered twice', () => {
    const held = { id: 'phones', name: 'Mobile Phones', latestRevision: 3 };

    expect(catalogueChoicesOf(listed, held)).toHaveLength(2);
  });
});

describe('a refusal goes when its value is changed', () => {
  const refused = {
    brand: 'Enter the brand',
    'company.name': 'Enter the name',
    'brands[1]': 'Too short',
    year: 'Must be a whole number',
  };

  test('only at the properties whose value changed, inside them too', () => {
    const before = { brand: '', company: { name: '' }, brands: ['a', 'b'], year: 'abc' };
    const after = { brand: 'Nokia', company: { name: 'Acme' }, brands: ['a', 'bb'], year: 'abc' };

    expect(withoutErrorsOfChanged(refused, before, after)).toEqual({
      year: 'Must be a whole number',
    });
  });

  test('nothing changed, nothing goes', () => {
    const values = { brand: '' };

    expect(withoutErrorsOfChanged(refused, values, { ...values })).toEqual(refused);
  });
});

describe('a refusal of the values, as the form is told it', () => {
  const refusalOf = (...fields: (string | null)[]) =>
    new ApiProblem({
      status: 400,
      code: 'validation-exception',
      title: 'Bad Request',
      detail: 'Some details are missing or invalid: check the highlighted fields',
      violations: fields.map((field) => ({ field, message: `Refused: ${field}` })),
    });

  test('what is refused of a field the form shows stands at the form’s values: the field says it, and no message beside it', () => {
    const told = refusalAtTheValues(refusalOf('brand', 'specs.weight', 'colours[1]'), [
      BRAND,
      { name: 'specs', label: 'Specs', dataType: { GROUP: 'Group' } },
      { name: 'colours', label: 'Colours', dataType: { LIST: 'List' } },
    ]);

    expect(told.violations.map((violation) => violation.field)).toEqual([
      'values',
      'values',
      'values',
    ]);
    expect(told).toMatchObject({ status: 400, code: 'validation-exception' });
  });

  test('what is refused of a property no field shows, or of none, is left to be said in a message', () => {
    const told = refusalAtTheValues(refusalOf('brand', 'unknown', null), [BRAND]);

    expect(told.violations.map((violation) => violation.field)).toEqual([
      'values',
      'unknown',
      null,
    ]);
  });
});
