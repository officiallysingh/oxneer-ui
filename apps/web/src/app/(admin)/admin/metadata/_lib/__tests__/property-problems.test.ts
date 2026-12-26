import {
  emptyOption,
  emptyProperty,
  propertyWithDataType,
  ruleOfType,
  type PropertyDraft,
  type RuleDraft,
} from '../property-draft';
import { draftProblems } from '../property-problems';

const field = (name: string, more: Partial<PropertyDraft> = {}): PropertyDraft => ({
  ...emptyProperty(),
  name,
  label: name,
  ...more,
});

/** Each problem as "place: message", the place written as the backend writes it. */
function problems(drafts: PropertyDraft[]): string[] {
  return draftProblems(drafts).map(
    ({ path, message }) =>
      `${path.map((part) => (typeof part === 'number' ? `[${part}]` : `.${part}`)).join('')}: ${message}`,
  );
}

const withRule = (rule: RuleDraft, more: Partial<PropertyDraft> = {}) =>
  problems([field('a', { validators: [rule], ...more })]);

test('fields that can be saved have no problem', () => {
  const group = { ...propertyWithDataType(field('display'), 'GROUP'), properties: [field('size')] };
  const list = propertyWithDataType(field('colours'), 'LIST');

  expect(problems([field('brand'), group, list])).toEqual([]);
});

describe('a name and a label', () => {
  test('are needed', () => {
    expect(problems([field('', { label: ' ' })])).toEqual([
      '.properties[0].name: Enter a name',
      '.properties[0].label: Enter a label',
    ]);
  });

  test('a name starts with a letter and has no space or dot; a label starts with a letter or a digit', () => {
    expect(
      problems([field('1st', { label: '(first)' }), field('first name'), field('a.b')]),
    ).toEqual([
      '.properties[0].name: Start with a letter, then letters, digits, _ or -',
      '.properties[0].label: Start with a letter or a digit',
      '.properties[1].name: Start with a letter, then letters, digits, _ or -',
      '.properties[2].name: Start with a letter, then letters, digits, _ or -',
    ]);
  });

  test('a label takes 100 characters', () => {
    expect(problems([field('a', { label: 'a'.repeat(101) })])).toEqual([
      '.properties[0].label: 100 characters at most',
    ]);
  });

  test('no two fields beside each other share a name; a field inside a group may have it', () => {
    const group = {
      ...propertyWithDataType(field('display'), 'GROUP'),
      properties: [field('size')],
    };

    expect(problems([field('size'), group, field('size')])).toEqual([
      '.properties[2].name: Another field beside this one has this name',
    ]);
  });
});

describe('a group and a list', () => {
  test('a group needs a field, and its fields are checked', () => {
    const empty = { ...propertyWithDataType(field('display'), 'GROUP'), properties: [] };
    const withUnnamed = { ...empty, properties: [field('', { label: 'Unnamed' })] };

    expect(problems([empty])).toEqual([
      '.properties[0].properties: A group needs at least one field',
    ]);
    expect(problems([withUnnamed])).toEqual(['.properties[0].properties[0].name: Enter a name']);
  });

  test('the fields and rules of what a list holds are checked at the list’s items', () => {
    const list = propertyWithDataType(field('accessories'), 'LIST');
    const ofGroups = {
      ...list,
      items: { ...list.items!, dataType: 'GROUP' as const, properties: [] },
    };
    const ofSized = { ...list, items: { ...list.items!, validators: [ruleOfType('SIZE')] } };

    expect(problems([ofGroups])).toEqual([
      '.properties[0].items.properties: A group needs at least one field',
    ]);
    expect(problems([ofSized])).toEqual([
      '.properties[0].items.validators[0].min: Enter a whole number, 0 or more',
      '.properties[0].items.validators[0].max: Enter a whole number, not below the least',
    ]);
  });
});

describe('a rule', () => {
  test('a size needs a least of 0 or more and a most not below it', () => {
    expect(withRule({ ...ruleOfType('SIZE'), min: '-1', max: '2' })).toEqual([
      '.properties[0].validators[0].min: Enter a whole number, 0 or more',
    ]);
    expect(withRule({ ...ruleOfType('SIZE'), min: '5', max: '2' })).toEqual([
      '.properties[0].validators[0].max: Enter a whole number, not below the least',
    ]);
    expect(withRule({ ...ruleOfType('SIZE'), min: '1.5', max: '' })).toHaveLength(2);
    expect(withRule({ ...ruleOfType('SIZE'), min: '0', max: '0' })).toEqual([]);
  });

  test('a least and a most need a number', () => {
    expect(withRule(ruleOfType('MIN'), { dataType: 'BIG_DECIMAL' })).toEqual([
      '.properties[0].validators[0].min: Enter a number',
    ]);
    expect(withRule({ ...ruleOfType('MAX'), max: 'ten' }, { dataType: 'INTEGER' })).toEqual([
      '.properties[0].validators[0].max: Enter a number',
    ]);
    expect(withRule({ ...ruleOfType('MAX'), max: '-0.5' }, { dataType: 'DOUBLE' })).toEqual([]);
  });

  test('a pattern must be a regular expression', () => {
    expect(withRule(ruleOfType('REGEX_PATTERN'))).toEqual([
      '.properties[0].validators[0].regex: Enter a pattern',
    ]);
    expect(withRule({ ...ruleOfType('REGEX_PATTERN'), regex: '[a' })).toEqual([
      '.properties[0].validators[0].regex: This is not a regular expression',
    ]);
    expect(withRule({ ...ruleOfType('REGEX_PATTERN'), regex: '^[A-Z]{4}$' })).toEqual([]);
  });

  test('a choice needs options, each with a value of its own and a label', () => {
    const option = (value: string, label: string) => ({ ...emptyOption(), value, label });
    const oneOf = (...options: ReturnType<typeof option>[]) => ({
      ...ruleOfType('ONE_OF'),
      options,
    });

    expect(withRule(oneOf())).toEqual([
      '.properties[0].validators[0].options: Add at least one option',
    ]);
    expect(
      withRule(oneOf(option('', 'Red'), option('red', ' '), option('red', 'Red again'))),
    ).toEqual([
      '.properties[0].validators[0].options[0].value: Enter a value',
      '.properties[0].validators[0].options[1].label: Enter a label',
      '.properties[0].validators[0].options[2].value: Another option has this value',
    ]);
  });

  test('the options of a number are numbers, of a whole number whole', () => {
    const numbers = {
      ...ruleOfType('ONE_OF'),
      options: [
        { ...emptyOption(), value: '64', label: '64 GB' },
        { ...emptyOption(), value: '1.5', label: 'One and a half' },
        { ...emptyOption(), value: 'many', label: 'Many' },
      ],
    };

    expect(withRule(numbers, { dataType: 'INTEGER' })).toEqual([
      '.properties[0].validators[0].options[1].value: Enter a whole number',
      '.properties[0].validators[0].options[2].value: Enter a whole number',
    ]);
    expect(withRule(numbers, { dataType: 'BIG_DECIMAL' })).toEqual([
      '.properties[0].validators[0].options[2].value: Enter a number',
    ]);
  });
});
