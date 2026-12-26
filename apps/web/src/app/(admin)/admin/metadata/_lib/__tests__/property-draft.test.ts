import { propertyToSend, type PropertyDefinition } from '@oxneer/api';

import {
  definitionsOf,
  draftsKeptOver,
  draftsOf,
  emptyProperty,
  itemWithDataType,
  propertyWithDataType,
  ruleOfType,
  type PropertyDraft,
} from '../property-draft';

const TEXT = { STRING: 'Text' } as const;

/** A definition as the backend answers it: a simple property, a group, and two lists. */
const answered: PropertyDefinition[] = [
  {
    name: 'brand',
    label: 'Brand',
    dataType: TEXT,
    required: true,
    validators: [
      { type: { NOT_BLANK: 'Not blank' }, message: 'Say the brand' },
      { type: { SIZE: 'Size' }, message: 'Two to forty', min: 2, max: 40 },
    ],
    attributes: { 'html:placeholder': 'Apple' },
    defaultValue: 'Apple',
  },
  {
    name: 'display',
    label: 'Display',
    dataType: { GROUP: 'Group of Properties' },
    required: false,
    properties: [
      {
        name: 'kind',
        label: 'Kind',
        dataType: TEXT,
        validators: [
          {
            type: { ONE_OF: 'One of' },
            message: 'Pick one',
            options: [
              { value: 'oled', label: 'OLED' },
              { value: 'lcd', label: 'LCD' },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'colours',
    label: 'Colours',
    dataType: { LIST: 'List of Values' },
    validators: [{ type: { SIZE: 'Size' }, message: 'Five at most', min: 0, max: 5 }],
    items: { dataType: TEXT, validators: [{ type: { NOT_BLANK: 'Not blank' }, message: 'x' }] },
  },
  {
    name: 'accessories',
    label: 'Accessories',
    dataType: { LIST: 'List of Values' },
    items: {
      dataType: { GROUP: 'Group of Properties' },
      properties: [{ name: 'original', label: 'Original', dataType: { BOOLEAN: 'Yes/No' } }],
    },
  },
];

const sent = (drafts: PropertyDraft[]) => definitionsOf(drafts).map(propertyToSend);

describe('a definition read from the backend', () => {
  test('goes back as it came: groups, lists, rules, attributes and the default value', () => {
    expect(sent(draftsOf(answered))).toEqual(answered.map(propertyToSend));
  });

  test('is held in the shape of the request, so that a refusal finds its field', () => {
    const [brand, display, colours, accessories] = draftsOf(answered);

    expect(brand).toMatchObject({ name: 'brand', dataType: 'STRING', defaultValue: 'Apple' });
    expect(brand?.validators[1]).toMatchObject({ type: 'SIZE', min: '2', max: '40' });
    expect(brand?.attributes).toEqual([
      expect.objectContaining({ name: 'html:placeholder', value: 'Apple' }),
    ]);
    expect(display?.properties[0]?.validators[0]?.options).toEqual([
      expect.objectContaining({ value: 'oled', label: 'OLED' }),
      expect.objectContaining({ value: 'lcd', label: 'LCD' }),
    ]);
    expect(colours?.items).toMatchObject({ dataType: 'STRING' });
    expect(accessories?.items?.properties[0]).toMatchObject({ name: 'original' });
  });

  test('gives every property, rule and option a key of its own', () => {
    const keys = JSON.stringify(draftsOf(answered)).match(/"key":"[^"]+"/g) ?? [];

    expect(keys.length).toBeGreaterThan(10);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('what is typed', () => {
  test('is trimmed, and what is empty is left out', () => {
    const draft: PropertyDraft = {
      ...emptyProperty(),
      name: ' weight ',
      label: ' Weight (kg) ',
      dataType: 'BIG_DECIMAL',
      validators: [
        { ...ruleOfType('MIN'), min: ' 0.5 ', message: '  ' },
        { ...ruleOfType('MAX'), max: '' },
      ],
      attributes: [
        { key: 'a1', name: 'ui:suffix', value: 'kg' },
        { key: 'a2', name: '', value: 'no name' },
        { key: 'a3', name: 'ui:suffix', value: 'a second of the same name' },
      ],
    };

    expect(sent([draft])).toEqual([
      {
        name: 'weight',
        label: 'Weight (kg)',
        dataType: 'BIG_DECIMAL',
        validators: [{ type: 'MIN', min: 0.5 }, { type: 'MAX' }],
        attributes: { 'ui:suffix': 'kg' },
      },
    ]);
  });

  test('a rule carries only what its type takes', () => {
    const size = { ...ruleOfType('SIZE'), min: '1', max: '3', regex: '^a$' };
    const pattern = { ...ruleOfType('REGEX_PATTERN'), regex: '^[A-Z]+$', min: '4' };

    const [definition] = sent([
      { ...emptyProperty(), name: 'a', label: 'A', validators: [size, pattern] },
    ]);

    expect(definition?.validators).toEqual([
      { type: 'SIZE', min: 1, max: 3 },
      { type: 'REGEX_PATTERN', regex: '^[A-Z]+$' },
    ]);
  });

  test('a default value that was cleared is not sent', () => {
    const cleared = { ...emptyProperty(), name: 'a', label: 'A', defaultValue: '' };

    expect(sent([cleared])[0]).not.toHaveProperty('defaultValue');
  });
});

describe('another data type', () => {
  const brand = draftsOf(answered)[0]!;

  test('keeps the name and the label and whether a value is required, and drops what belonged to the old type', () => {
    const asNumber = propertyWithDataType(
      { ...brand, validators: [ruleOfType('NOT_NULL'), ...brand.validators] },
      'INTEGER',
    );

    expect(asNumber).toMatchObject({ name: 'brand', label: 'Brand', dataType: 'INTEGER' });
    expect(asNumber.validators.map((rule) => rule.type)).toEqual(['NOT_NULL']);
    expect(asNumber.defaultValue).toBeNull();
    expect(asNumber.attributes).toEqual(brand.attributes);
  });

  test('a group starts with one property and takes no rule; a list starts as a list of texts', () => {
    const group = propertyWithDataType({ ...brand, validators: [ruleOfType('NOT_NULL')] }, 'GROUP');
    const list = propertyWithDataType(group, 'LIST');

    expect(group.validators).toEqual([]);
    expect(group.properties).toHaveLength(1);
    expect(group.items).toBeNull();
    expect(list.properties).toEqual([]);
    expect(list.items).toMatchObject({ dataType: 'STRING', validators: [], properties: [] });
  });

  test('the items of a list become groups with a property, and single values again', () => {
    const list = propertyWithDataType(brand, 'LIST');

    const ofGroups = itemWithDataType(list.items!, 'GROUP');
    expect(ofGroups.properties).toHaveLength(1);
    expect(itemWithDataType(ofGroups, 'LOCAL_DATE')).toMatchObject({
      dataType: 'LOCAL_DATE',
      properties: [],
    });
  });
});

describe('the drafts of a later read', () => {
  test('are the ones shown where both hold the same fields: a card keeps its key, and so stays open', () => {
    const shown = draftsOf(answered);

    expect(draftsKeptOver(shown, draftsOf(answered))).toBe(shown);
  });

  test('are the ones read where a field differs, and where nothing is shown yet', () => {
    const shown = draftsOf(answered);
    const read = draftsOf(
      answered.map((field, index) => (index ? field : { ...field, label: 'Maker' })),
    );

    expect(draftsKeptOver(shown, read)).toBe(read);
    expect(draftsKeptOver(undefined, read)).toBe(read);
  });
});
