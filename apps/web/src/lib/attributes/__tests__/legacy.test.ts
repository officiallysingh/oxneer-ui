/** A property of the model of before, read as a definition of the backend's model. */
import type { PropertyDef } from '@oxneer/api/legacy';

import {
  dataTypeOf,
  isRequired,
  itemOf,
  optionsOf,
  propertiesOf,
  ruleOf,
  shapeOf,
} from '../definition';
import { definitionOfLegacy, isListType, resolveDataType, shapeOfLegacyType } from '../legacy';

const leaf = (name: string, dataType = 'STRING', more: Partial<PropertyDef> = {}) =>
  ({ type: 'SIMPLE_PROPERTY', name, label: name, dataType, ...more }) as PropertyDef;

describe('shapeOfLegacyType', () => {
  test('a value, a group and a list', () => {
    expect(shapeOfLegacyType('SIMPLE_PROPERTY')).toBe('VALUE');
    expect(shapeOfLegacyType('COMPLEX_PROPERTY')).toBe('VALUE');
    expect(shapeOfLegacyType('COMPOSITE_PROPERTY')).toBe('GROUP');
    expect(shapeOfLegacyType('LIST_PROPERTY')).toBe('LIST');
    expect(shapeOfLegacyType('SET_PROPERTY')).toBe('LIST');
    expect(shapeOfLegacyType(undefined)).toBeUndefined();
  });
});

describe('definitionOfLegacy', () => {
  test('a single value keeps its name, label, attributes and data type', () => {
    const definition = definitionOfLegacy(
      leaf('price', 'BIG_DECIMAL', { label: 'Price', attributes: { 'form:prefix': '₹' } }),
    );

    expect(definition.name).toBe('price');
    expect(definition.label).toBe('Price');
    expect(definition.attributes).toEqual({ 'form:prefix': '₹' });
    expect(dataTypeOf(definition)).toBe('BIG_DECIMAL');
    expect(shapeOf(definition)).toBe('VALUE');
  });

  test('a data type written as a pair, as an answer of the backend has it, is read too', () => {
    const fromAnswer = leaf('storage', undefined, {
      dataType: { INTEGER: 'Whole Number' } as unknown as PropertyDef['dataType'],
    });

    expect(dataTypeOf(definitionOfLegacy(fromAnswer))).toBe('INTEGER');
  });

  test.each(['ZONED_DATE_TIME', 'INSTANT', 'SOMETHING_NEW', 'GROUP', 'LIST'])(
    'the data type %s, which no single value of the backend has, is shown as text',
    (dataType) => {
      expect(dataTypeOf(definitionOfLegacy(leaf('when', dataType)))).toBe('STRING');
    },
  );

  test('its rules are read by name, with their parts', () => {
    const definition = definitionOfLegacy(
      leaf('name', 'STRING', {
        validators: [
          { type: 'NOT_BLANK', message: 'Enter the name' },
          { type: 'SIZE', min: 2, max: 40 },
        ],
      } as Partial<PropertyDef>),
    );

    expect(ruleOf(definition, 'NOT_BLANK')?.message).toBe('Enter the name');
    expect(ruleOf(definition, 'SIZE')).toMatchObject({ min: 2, max: 40, message: '' });
    expect(isRequired(definition)).toBe(true);
    expect(optionsOf(definition)).toBeNull();
  });

  test('"required" as the old screen set it is kept', () => {
    expect(isRequired(definitionOfLegacy(leaf('name', 'STRING', { required: true })))).toBe(true);
    expect(isRequired(definitionOfLegacy(leaf('name')))).toBe(false);
  });

  test('a composite is a group of its children, at any depth', () => {
    const definition = definitionOfLegacy({
      type: 'COMPOSITE_PROPERTY',
      name: 'display',
      label: 'Display',
      dataType: 'STRING',
      value: [
        leaf('size', 'DOUBLE'),
        {
          type: 'COMPOSITE_PROPERTY',
          name: 'glass',
          label: 'Glass',
          dataType: 'STRING',
          value: [leaf('maker')],
        },
      ],
    } as PropertyDef);

    expect(shapeOf(definition)).toBe('GROUP');
    const [size, glass] = propertiesOf(definition);
    expect(dataTypeOf(size!)).toBe('DOUBLE');
    expect(shapeOf(glass!)).toBe('GROUP');
    expect(propertiesOf(glass!).map((property) => property.name)).toEqual(['maker']);
  });

  test.each(['LIST_PROPERTY', 'SET_PROPERTY'] as const)(
    'a %s with children is a list of groups',
    (type) => {
      const definition = definitionOfLegacy({
        type,
        name: 'accessories',
        label: 'Accessories',
        dataType: 'STRING',
        value: [leaf('name'), leaf('original', 'BOOLEAN')],
      } as PropertyDef);

      expect(shapeOf(definition)).toBe('LIST');
      const item = itemOf(definition);
      expect(item && shapeOf(item)).toBe('GROUP');
      expect(item && propertiesOf(item).map((property) => property.name)).toEqual([
        'name',
        'original',
      ]);
    },
  );

  test('a list without children is a list of single values of its data type', () => {
    const definition = definitionOfLegacy({
      type: 'LIST_PROPERTY',
      name: 'sizes',
      label: 'Sizes',
      dataType: 'INTEGER',
    } as PropertyDef);

    const item = itemOf(definition);
    expect(item && dataTypeOf(item)).toBe('INTEGER');
    expect(item && shapeOf(item)).toBe('VALUE');
  });
});

describe('isListType and resolveDataType', () => {
  it('knows the two list types of before', () => {
    expect(isListType('LIST_PROPERTY')).toBe(true);
    expect(isListType('SET_PROPERTY')).toBe(true);
    expect(isListType('COMPOSITE_PROPERTY')).toBe(false);
    expect(isListType(undefined)).toBe(false);
  });

  it('reads a data type written as its name or as a pair', () => {
    expect(resolveDataType('STRING')).toBe('STRING');
    expect(resolveDataType({ INTEGER: 'Integer' })).toBe('INTEGER');
    expect(resolveDataType(undefined)).toBe('');
    expect(resolveDataType({})).toBe('');
  });
});
