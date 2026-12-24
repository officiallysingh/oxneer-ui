/** The definition readers against definitions the backend answered: a form and a catalogue, each with every kind of property. */
import type {
  DataTypeName,
  DefinitionRevision,
  PropertyDefinition,
  PropertyRuleName,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  KIND_OF_DATA_TYPE,
  dataTypeOf,
  isGroup,
  isList,
  isRequired,
  itemOf,
  kindOf,
  optionsOf,
  propertiesOf,
  ruleOf,
  rulesOf,
  shapeOf,
  type PropertyKind,
  type PropertyShape,
} from '../definition';

type NameAndLabel = Record<string, string>;

function propertiesOfAnswer(file: string): PropertyDefinition[] {
  return (recordedAnswer(file).body as DefinitionRevision).properties ?? [];
}

const form = propertiesOfAnswer('217-definition-form-revision.json');
const catalogue = propertiesOfAnswer('212-definition-catalogue-revision.json');

function named(properties: PropertyDefinition[], name: string): PropertyDefinition {
  const property = properties.find((candidate) => candidate.name === name);
  if (!property) throw new Error(`The recorded definition has no property ${name}`);
  return property;
}

function namesOfAnswer(file: string): string[] {
  return (recordedAnswer(file).body as NameAndLabel[]).map((pair) => Object.keys(pair)[0]!);
}

describe('the data types', () => {
  test('are the ones the backend lists, in its order', () => {
    expect(Object.keys(KIND_OF_DATA_TYPE)).toEqual(namesOfAnswer('206-model-data-types.json'));
  });

  test.each<[string, DataTypeName, PropertyKind]>([
    ['occupation', 'STRING', 'TEXT'],
    ['experience', 'INTEGER', 'WHOLE_NUMBER'],
    ['turnover', 'BIG_DECIMAL', 'DECIMAL'],
    ['registered', 'BOOLEAN', 'YES_NO'],
    ['since', 'LOCAL_DATE', 'CALENDAR'],
    ['licence', 'FILE', 'FILE'],
    ['office', 'ADDRESS', 'ADDRESS'],
    ['warehouse', 'COORDINATES', 'COORDINATES'],
    ['company', 'GROUP', 'GROUP'],
    ['brands', 'LIST', 'LIST'],
  ])('the form’s %s is a %s, of kind %s', (name, dataType, kind) => {
    const property = named(form, name);

    expect(dataTypeOf(property)).toBe(dataType);
    expect(kindOf(property)).toBe(kind);
  });

  test.each<[string, DataTypeName, PropertyKind]>([
    ['storage', 'INTEGER', 'WHOLE_NUMBER'],
    ['bought', 'YEAR_MONTH', 'CALENDAR'],
    ['warranty', 'PERIOD', 'TIME_SPAN'],
    ['invoice', 'FILE', 'FILE'],
    ['pickup', 'ADDRESS', 'ADDRESS'],
  ])('the catalogue’s %s is a %s, of kind %s', (name, dataType, kind) => {
    const property = named(catalogue, name);

    expect(dataTypeOf(property)).toBe(dataType);
    expect(kindOf(property)).toBe(kind);
  });

  test.each<[DataTypeName, PropertyKind]>([
    ['BYTE', 'WHOLE_NUMBER'],
    ['SHORT', 'WHOLE_NUMBER'],
    ['LONG', 'WHOLE_NUMBER'],
    ['BIG_INTEGER', 'WHOLE_NUMBER'],
    ['FLOAT', 'DECIMAL'],
    ['DOUBLE', 'DECIMAL'],
    ['YEAR', 'CALENDAR'],
    ['MONTH', 'CALENDAR'],
    ['DAY_OF_WEEK', 'CALENDAR'],
    ['LOCAL_TIME', 'CALENDAR'],
    ['LOCAL_DATE_TIME', 'CALENDAR'],
    ['OFFSET_TIME', 'CALENDAR'],
    ['OFFSET_DATE_TIME', 'CALENDAR'],
    ['DURATION', 'TIME_SPAN'],
  ])('%s is of kind %s', (dataType, kind) => {
    expect(KIND_OF_DATA_TYPE[dataType]).toBe(kind);
  });
});

describe('the shape of a property', () => {
  test.each<[string, PropertyShape]>([
    ['occupation', 'VALUE'],
    ['licence', 'VALUE'],
    ['office', 'VALUE'],
    ['company', 'GROUP'],
    ['brands', 'LIST'],
    ['references', 'LIST'],
  ])('%s holds a %s', (name, shape) => {
    expect(shapeOf(named(form, name))).toBe(shape);
  });

  test('only a GROUP is a group and only a LIST is a list', () => {
    expect(form.filter(isGroup).map((property) => property.name)).toEqual(['company']);
    expect(form.filter(isList).map((property) => property.name)).toEqual(['brands', 'references']);
  });
});

describe('what a group and a list hold', () => {
  test('a group has its properties, and a group among them has its own', () => {
    const company = named(form, 'company');
    const contact = named(propertiesOf(company), 'contact');

    expect(propertiesOf(company).map((property) => property.name)).toEqual([
      'name',
      'size',
      'contact',
    ]);
    expect(isGroup(contact)).toBe(true);
    expect(propertiesOf(contact).map((property) => property.name)).toEqual(['name', 'phone']);
  });

  test('a property that is no group has no properties', () => {
    expect(propertiesOf(named(form, 'occupation'))).toEqual([]);
    expect(propertiesOf(named(form, 'brands'))).toEqual([]);
  });

  test('a list of single values has an item with a data type and its rules', () => {
    const item = itemOf(named(form, 'brands'));

    expect(item && dataTypeOf(item)).toBe('STRING');
    expect(item && shapeOf(item)).toBe('VALUE');
    expect(item && ruleOf(item, 'NOT_BLANK')?.message).toBe('A brand needs a name');
    expect(item && isRequired(item)).toBe(true);
  });

  test('a list of groups has an item with the properties of each row', () => {
    const item = itemOf(named(form, 'references'));

    expect(item && shapeOf(item)).toBe('GROUP');
    expect(item && propertiesOf(item).map((property) => property.name)).toEqual(['name', 'years']);
    expect(item && isRequired(item)).toBe(false);
  });

  test('a property that is no list has no item', () => {
    expect(itemOf(named(form, 'occupation'))).toBeNull();
    expect(itemOf(named(form, 'company'))).toBeNull();
  });

  test('a property changed from a list to a text on a builder screen has no item, although one is left on it', () => {
    const noLongerAList = { ...named(form, 'brands'), dataType: { STRING: 'Text' } as const };

    expect(itemOf(noLongerAList)).toBeNull();
  });

  test('a list read without its item has none', () => {
    const withoutItem = { ...named(form, 'brands'), items: undefined };

    expect(itemOf(withoutItem)).toBeNull();
  });
});

describe('the rules of a property', () => {
  test('are read by name, with what each carries', () => {
    const occupation = named(form, 'occupation');
    const phone = named(
      propertiesOf(named(propertiesOf(named(form, 'company')), 'contact')),
      'phone',
    );

    expect(rulesOf(occupation).map((rule) => Object.keys(rule.type)[0])).toEqual([
      'NOT_BLANK',
      'SIZE',
    ]);
    expect(ruleOf(occupation, 'SIZE')).toMatchObject({ min: 2, max: 60 });
    expect(ruleOf(occupation, 'NOT_BLANK')?.message).toBe('Enter your occupation');
    expect(ruleOf(named(form, 'experience'), 'MIN')?.min).toBe(0);
    expect(ruleOf(named(form, 'experience'), 'MAX')?.max).toBe(60);
    expect(ruleOf(phone, 'REGEX_PATTERN')?.regex).toBe('^[0-9]{10}$');
    expect(ruleOf(named(form, 'brands'), 'SIZE')).toMatchObject({ min: 1, max: 5 });
  });

  test('a rule the property does not have is undefined, and a property without rules has none', () => {
    expect(ruleOf(named(form, 'occupation'), 'EMAIL')).toBeUndefined();
    expect(rulesOf(named(form, 'office'))).toEqual([]);
    expect(ruleOf(named(form, 'office'), 'NOT_NULL')).toBeUndefined();
  });

  test('every rule name the recorded definitions use is one a STRING or a LIST may have, or a number’s or a date’s', () => {
    const offered = new Set([
      ...namesOfAnswer('207-model-validators-string.json'),
      ...namesOfAnswer('208-model-validators-list.json'),
    ]);
    const ofText = [named(form, 'occupation'), named(form, 'email'), named(form, 'category')];

    for (const property of ofText) {
      for (const rule of rulesOf(property)) expect(offered).toContain(Object.keys(rule.type)[0]);
    }
  });
});

describe('whether a value is required', () => {
  test.each<[string, boolean]>([
    ['occupation', true],
    ['category', true],
    ['licence', true],
    ['email', false],
    ['experience', false],
    ['company', false],
    ['brands', false],
  ])('the form’s %s: %s, as the answer says', (name, required) => {
    expect(isRequired(named(form, name))).toBe(required);
  });

  test('a required property inside a group that is not required', () => {
    expect(isRequired(named(propertiesOf(named(form, 'company')), 'name'))).toBe(true);
  });

  /** A definition being written on a screen has no `required` yet: the backend works it out on saving. */
  function withoutRequired(name: string): PropertyDefinition {
    return { ...named(form, name), required: undefined };
  }

  test.each<[string, boolean]>([
    ['occupation', true],
    ['category', true],
    ['email', false],
    ['office', false],
  ])('without the answer’s word, the rules say it for %s: %s', (name, required) => {
    expect(isRequired(withoutRequired(name))).toBe(required);
  });

  test.each<[PropertyRuleName, boolean]>([
    ['NOT_NULL', true],
    ['NOT_EMPTY', true],
    ['NOT_BLANK', true],
    ['SIZE', false],
    ['EMAIL', false],
  ])('a %s rule alone requires a value: %s', (rule, required) => {
    const property = {
      name: 'x',
      label: 'X',
      dataType: { STRING: 'Text' },
      validators: [{ type: { [rule]: 'Label' }, message: 'm', min: 1, max: 2 }],
    } as unknown as PropertyDefinition;

    expect(isRequired(property)).toBe(required);
  });

  test('the answer’s word counts over the rules', () => {
    const property = { ...named(form, 'occupation'), required: false };

    expect(isRequired(property)).toBe(false);
  });
});

describe('the options of a property', () => {
  test('a ONE_OF rule names the values and their labels, in its order', () => {
    expect(optionsOf(named(form, 'category'))).toEqual([
      { value: 'RETAIL', label: 'Retail' },
      { value: 'WHOLESALE', label: 'Wholesale' },
      { value: 'EXPORT', label: 'Export' },
    ]);
  });

  test('the values of a number’s options are texts, as the backend keeps them', () => {
    expect(optionsOf(named(catalogue, 'storage'))?.map((option) => option.value)).toEqual([
      '64',
      '128',
      '256',
    ]);
  });

  test('a property without the rule has no options', () => {
    expect(optionsOf(named(form, 'occupation'))).toBeNull();
    expect(optionsOf(named(form, 'office'))).toBeNull();
  });
});
