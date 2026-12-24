/** The values of a record in the shapes of before: read from `embedded`, written as `pathWiseState`. */
import type { ManagedTypeVM, PropertyDef } from '@oxneer/api/legacy';

import { buildPathWiseState, embeddedToValues, mergeDefs } from '../legacy-values';

describe('embedded listing data', () => {
  const embedded = [
    { type: 'COMPLEX_PROPERTY', name: 'brand', label: 'Brand', value: 'Samsung' },
    {
      type: 'COMPOSITE_PROPERTY',
      name: 'dims',
      label: 'Dimensions',
      value: [{ type: 'COMPLEX_PROPERTY', name: 'width', label: 'Width', value: 7.9 }],
    },
    {
      type: 'LIST_PROPERTY',
      name: 'specs',
      label: 'Specs',
      value: [[{ type: 'COMPLEX_PROPERTY', name: 'k', label: 'K', value: 'v' }], { k: 'w' }],
    },
  ];

  it('normalizes composites and list items to plain objects', () => {
    expect(embeddedToValues(embedded)).toEqual({
      brand: 'Samsung',
      dims: { width: 7.9 },
      specs: [{ k: 'v' }, { k: 'w' }],
    });
  });

  it('keeps managed defs and appends unknown embedded props', () => {
    const defs = [{ type: 'COMPLEX_PROPERTY', name: 'brand', label: 'Make', dataType: 'STRING' }];
    const merged = mergeDefs(defs as PropertyDef[], embedded);
    expect(merged.map((d) => d.name)).toEqual(['brand', 'dims', 'specs']);
    expect(merged[0]!.label).toBe('Make');
    expect(merged[1]!.value?.map((c) => c.name)).toEqual(['width']);
  });
});

describe('buildPathWiseState', () => {
  const leaf = (name: string, dataType: string) =>
    ({ type: 'COMPLEX_PROPERTY', name, label: name, dataType }) as PropertyDef;
  const managedType = {
    properties: [
      leaf('brand', 'STRING'),
      leaf('storage', 'INTEGER'),
      leaf('price', 'BIG_DECIMAL'),
      leaf('boxed', 'BOOLEAN'),
      {
        type: 'COMPOSITE_PROPERTY',
        name: 'display',
        label: 'Display',
        dataType: 'STRING',
        value: [leaf('size', 'DOUBLE'), leaf('type', 'STRING')],
      },
      { type: 'LIST_PROPERTY', name: 'colours', label: 'Colours', dataType: 'STRING' },
    ],
  } as unknown as ManagedTypeVM;

  it('writes each value under its path, a group flattened with dots', () => {
    const values = {
      brand: 'Apple',
      storage: '128',
      price: '79900.5',
      boxed: 'true',
      display: { size: '6.1', type: 'OLED' },
      colours: ['Black', 'Silver'],
    };
    expect(buildPathWiseState(values, managedType)).toEqual({
      brand: 'Apple',
      storage: 128,
      price: 79900.5,
      boxed: true,
      'display.size': 6.1,
      'display.type': 'OLED',
      colours: ['Black', 'Silver'],
    });
  });

  it('leaves out what is empty and what the type does not have', () => {
    const values = { brand: '  ', storage: '', display: {}, colours: [], unknown: 'x' };
    expect(buildPathWiseState(values, managedType)).toEqual({});
  });

  it('keeps a number that cannot be read as the text typed', () => {
    expect(buildPathWiseState({ storage: 'many' }, managedType)).toEqual({ storage: 'many' });
  });

  it('writes nothing without a type', () => {
    expect(buildPathWiseState({ brand: 'Apple' }, null)).toEqual({});
    expect(buildPathWiseState({ brand: 'Apple' }, undefined)).toEqual({});
  });
});
