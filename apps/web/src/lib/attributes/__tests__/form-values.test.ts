/** The values of a form against what the backend recorded: definitions, a refusal, a saved record. */
import { problemOfAnswer, type DefinitionRevision, type PropertyDefinition } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  asList,
  asMap,
  colourInputValueOf,
  errorsWithoutField,
  fieldPathsOf,
  hasErrorAt,
  initialValuesOf,
  isBlank,
  itemPathOf,
  numberValueOf,
  pathOf,
  propertyErrorsOf,
  textOf,
  valuesToSend,
  withValueAt,
  yesNoOf,
  type PropertyValues,
} from '../form-values';

function propertiesOfAnswer(file: string): PropertyDefinition[] {
  return (recordedAnswer(file).body as DefinitionRevision).properties ?? [];
}

const form = propertiesOfAnswer('217-definition-form-revision.json');
const catalogue = propertiesOfAnswer('212-definition-catalogue-revision.json');
/** What the backend answered for a listing whose values it took. */
const savedValues = (
  recordedAnswer('229-listing-with-values.json').body as { properties: { values: PropertyValues } }
).properties.values;

function recordedRefusal() {
  const answer = recordedAnswer('225-listing-values-refused.json');
  return problemOfAnswer(answer.status, answer.body);
}

describe('paths', () => {
  test('a property under a group, and at the top', () => {
    expect(pathOf('company', 'name')).toBe('company.name');
    expect(pathOf(null, 'brand')).toBe('brand');
    expect(pathOf('', 'brand')).toBe('brand');
    expect(pathOf('accessories[0]', 'name')).toBe('accessories[0].name');
  });

  test('an entry of a list', () => {
    expect(itemPathOf('colours', 1)).toBe('colours[1]');
  });
});

describe('changing the value at a path', () => {
  const values = {
    brand: 'Apple',
    display: { size: 6.1, type: 'OLED' },
    colours: ['Black', 'Silver'],
    accessories: [{ name: 'Charger' }, { name: 'Case' }],
  };

  test('a property at the top', () => {
    expect(withValueAt(values, 'brand', 'Nokia')).toEqual({ ...values, brand: 'Nokia' });
    expect(withValueAt({}, 'brand', 'Nokia')).toEqual({ brand: 'Nokia' });
  });

  test('a property of a group, also of a group that has no value yet', () => {
    expect(withValueAt(values, 'display.type', 'LCD').display).toEqual({ size: 6.1, type: 'LCD' });
    expect(withValueAt({}, 'company.contact.name', 'Asha')).toEqual({
      company: { contact: { name: 'Asha' } },
    });
  });

  test('an entry of a list, and a property inside an entry', () => {
    expect(withValueAt(values, 'colours[1]', 'Gold').colours).toEqual(['Black', 'Gold']);
    expect(withValueAt(values, 'accessories[0].name', 'Cable').accessories).toEqual([
      { name: 'Cable' },
      { name: 'Case' },
    ]);
  });

  test('a whole list', () => {
    expect(withValueAt(values, 'colours', ['Red']).colours).toEqual(['Red']);
  });

  test('an entry that is no longer there is written nowhere', () => {
    expect(withValueAt(values, 'colours[2]', 'Gold')).toEqual(values);
    expect(withValueAt(values, 'accessories[5].name', 'Cable')).toEqual(values);
    expect(withValueAt({}, 'colours[0]', 'Gold')).toEqual({});
  });

  test('nothing is changed in place, and what is not on the path stays the same object', () => {
    const changed = withValueAt(values, 'accessories[0].name', 'Cable');

    expect(values.accessories[0]).toEqual({ name: 'Charger' });
    expect(changed).not.toBe(values);
    expect(changed.display).toBe(values.display);
    expect(asList(changed.accessories)[1]).toBe(values.accessories[1]);
  });
});

describe('reading a value', () => {
  test.each([undefined, null, ''])('%p is blank', (value) => expect(isBlank(value)).toBe(true));
  test.each([0, false, ' ', 'a', [], {}])('%p is a value', (value) =>
    expect(isBlank(value)).toBe(false),
  );

  test('a map, a list and a text are read only from what is one', () => {
    expect(asMap({ a: 1 })).toEqual({ a: 1 });
    expect(asMap([1])).toEqual({});
    expect(asMap(null)).toEqual({});
    expect(asMap('text')).toEqual({});
    expect(asList([1, 2])).toEqual([1, 2]);
    expect(asList({ length: 1 })).toEqual([]);
    expect(textOf('a')).toBe('a');
    expect(textOf(128)).toBe('128');
    expect(textOf(false)).toBe('false');
    expect(textOf({})).toBe('');
    expect(textOf(null)).toBe('');
  });

  test('yes and no, also from the text an older record kept', () => {
    expect(yesNoOf(true)).toBe(true);
    expect(yesNoOf('true')).toBe(true);
    expect(yesNoOf(false)).toBe(false);
    expect(yesNoOf('false')).toBe(false);
    expect(yesNoOf('')).toBeUndefined();
    expect(yesNoOf(undefined)).toBeUndefined();
  });

  test('a colour input shows the colour, or black for what is none', () => {
    expect(colourInputValueOf('#Ff8800')).toBe('#Ff8800');
    expect(colourInputValueOf('red')).toBe('#000000');
    expect(colourInputValueOf('')).toBe('#000000');
  });
});

describe('what a number field keeps', () => {
  test('nothing for an empty field', () => {
    expect(numberValueOf('INTEGER', '')).toBeUndefined();
    expect(numberValueOf('BIG_DECIMAL', '  ')).toBeUndefined();
  });

  test('a number for a whole number', () => {
    expect(numberValueOf('LONG', '12')).toBe(12);
    expect(numberValueOf('BIG_INTEGER', '-12')).toBe(-12);
    expect(numberValueOf('INTEGER', '128')).toBe(128);
    expect(numberValueOf('SHORT', '-4')).toBe(-4);
    expect(numberValueOf('BYTE', ' 7 ')).toBe(7);
  });

  test('a number for a floating one, once it is typed out', () => {
    expect(numberValueOf('DOUBLE', '6.1')).toBe(6.1);
    expect(numberValueOf('FLOAT', '3.')).toBe('3.');
    expect(numberValueOf('DOUBLE', '1.50')).toBe('1.50');
  });

  test('the text as typed for money, digit for digit', () => {
    expect(numberValueOf('BIG_DECIMAL', '79900.50')).toBe('79900.50');
    expect(numberValueOf('BIG_DECIMAL', '0.1')).toBe('0.1');
    expect(numberValueOf('BIG_DECIMAL', '12')).toBe('12');
  });

  test('the text as typed for a whole number too large for JavaScript', () => {
    expect(numberValueOf('LONG', '9007199254740993')).toBe('9007199254740993');
    expect(numberValueOf('BIG_INTEGER', '123456789012345678901234567890')).toBe(
      '123456789012345678901234567890',
    );
    expect(numberValueOf('LONG', '9007199254740991')).toBe(9007199254740991);
  });

  test('the text as typed for what is no whole number, for the backend to refuse', () => {
    expect(numberValueOf('INTEGER', '1.5')).toBe('1.5');
    expect(numberValueOf('INTEGER', '007')).toBe('007');
  });
});

describe('what a new record starts with', () => {
  const withDefaults: PropertyDefinition[] = [
    { ...named(catalogue, 'brand'), defaultValue: 'Apple' },
    named(catalogue, 'storage'),
    {
      ...named(catalogue, 'display'),
      properties: [
        { ...named(propertiesIn(catalogue, 'display'), 'type'), defaultValue: 'OLED' },
        named(propertiesIn(catalogue, 'display'), 'size'),
      ],
    },
    named(catalogue, 'colours'),
  ];

  test('the default values, inside a group too, and nothing else', () => {
    expect(initialValuesOf(withDefaults)).toEqual({ brand: 'Apple', display: { type: 'OLED' } });
  });

  test('nothing for a definition without default values', () => {
    expect(initialValuesOf(catalogue)).toEqual({});
  });
});

describe('the values as the backend takes them', () => {
  test('a record the backend took is sent again as it is', () => {
    expect(valuesToSend(catalogue, savedValues)).toEqual(savedValues);
  });

  test('what was left empty is left out', () => {
    const sent = valuesToSend(catalogue, {
      brand: '',
      storage: undefined,
      price: null,
      boxed: false,
      display: { size: '', type: '' },
      pickup: { pinCode: '', city: '' },
    });

    expect(sent).toEqual({ boxed: false, colours: [], accessories: [] });
  });

  test('a key the definition does not have is left out, at any depth', () => {
    const sent = valuesToSend(catalogue, {
      brand: 'Apple',
      extra: 'x',
      display: { type: 'OLED', glass: 'x' },
      accessories: [{ name: 'Case', colour: 'x' }],
    });

    expect(sent).toEqual({
      brand: 'Apple',
      display: { type: 'OLED' },
      colours: [],
      accessories: [{ name: 'Case' }],
    });
  });

  test('an address and coordinates lose their empty parts', () => {
    const sent = valuesToSend([named(form, 'office'), named(form, 'warehouse')], {
      office: { pinCode: '400001', city: 'Mumbai', landmark: '' },
      warehouse: { latitude: 18.9, longitude: undefined },
    });

    expect(sent).toEqual({
      office: { pinCode: '400001', city: 'Mumbai' },
      warehouse: { latitude: 18.9 },
    });
  });

  test('every entry of a list stays, so that the backend counts them as the person sees them', () => {
    const sent = valuesToSend(catalogue, {
      colours: ['Black', '', 'Silver'],
      accessories: [{ name: '' }, { name: 'Case', original: false }],
    });

    expect(sent).toEqual({
      colours: ['Black', '', 'Silver'],
      accessories: [{}, { name: 'Case', original: false }],
    });
  });

  test('an empty entry is an empty text in a list of texts, and no value in any other list', () => {
    const numbers: PropertyDefinition = {
      ...named(catalogue, 'colours'),
      name: 'sizes',
      items: { dataType: named(catalogue, 'storage').dataType },
    };

    expect(valuesToSend([numbers], { sizes: [64, '', undefined] })).toEqual({
      sizes: [64, null, null],
    });
    expect(valuesToSend([named(catalogue, 'colours')], { colours: [undefined, null] })).toEqual({
      colours: ['', ''],
    });
  });

  test('a list is always sent, empty when nobody touched it, so that its smallest size is checked', () => {
    expect(valuesToSend(catalogue, {})).toEqual({ colours: [], accessories: [] });
    expect(valuesToSend(catalogue, { colours: [], accessories: null })).toEqual({
      colours: [],
      accessories: [],
    });
  });

  test('a list inside a group and inside an entry of a list is sent too', () => {
    const tags: PropertyDefinition = { ...named(catalogue, 'colours'), name: 'tags' };
    const display = named(catalogue, 'display');
    const accessories = named(catalogue, 'accessories');
    const nested: PropertyDefinition[] = [
      { ...display, properties: [...propertiesIn(catalogue, 'display'), tags] },
      {
        ...accessories,
        items: { ...accessories.items!, properties: [...accessories.items!.properties!, tags] },
      },
    ];

    expect(valuesToSend(nested, { accessories: [{ name: 'Case' }] })).toEqual({
      display: { tags: [] },
      accessories: [{ name: 'Case', tags: [] }],
    });
  });
});

describe('what the backend refused', () => {
  test('each sentence by the path of its property', () => {
    const { errors, withoutProperty } = propertyErrorsOf(recordedRefusal().violations);

    expect(errors).toMatchObject({
      brand: 'Enter the brand',
      storage: 'Choose a storage size',
      'accessories[0].name': 'Name the accessory',
    });
    expect(errors['display.size']).toContain('must be a Decimal Number');
    expect(errors['colours[1]']).toContain('must not be null');
    expect(Object.keys(errors)).toHaveLength(7);
    expect(withoutProperty).toEqual([]);
  });

  test('two sentences about one property are joined, a repeated one is said once', () => {
    const { errors } = propertyErrorsOf([
      { field: 'brand', message: 'Enter the brand' },
      { field: 'brand', message: 'At most 40 letters' },
      { field: 'brand', message: 'Enter the brand' },
    ]);

    expect(errors).toEqual({ brand: 'Enter the brand · At most 40 letters' });
  });

  test('a violation that names no property is given back apart', () => {
    const general = { field: null, message: 'The listing is closed' };

    expect(propertyErrorsOf([general])).toEqual({ errors: {}, withoutProperty: [general] });
  });

  test('a section knows that something inside it was refused', () => {
    const { errors } = propertyErrorsOf(recordedRefusal().violations);

    expect(hasErrorAt(errors, 'display')).toBe(true);
    expect(hasErrorAt(errors, 'colours')).toBe(true);
    expect(hasErrorAt(errors, 'accessories')).toBe(true);
    expect(hasErrorAt(errors, 'accessories[0]')).toBe(true);
    expect(hasErrorAt(errors, 'accessories[1]')).toBe(false);
    expect(hasErrorAt(errors, 'brand')).toBe(true);
    expect(hasErrorAt(errors, 'pickup')).toBe(false);
    // "brand" is not inside "bra", nor "display.size" inside "display.s".
    expect(hasErrorAt(errors, 'bra')).toBe(false);
    expect(hasErrorAt(errors, 'display.s')).toBe(false);
  });

  test('the paths a form shows a field at: properties, group properties, list entries', () => {
    const paths = fieldPathsOf(catalogue, {
      colours: ['Black', 'Silver'],
      accessories: [{ name: 'Case' }],
    });

    expect(paths).toContain('brand');
    expect(paths).toContain('display');
    expect(paths).toContain('display.size');
    expect(paths).toContain('colours');
    expect(paths).toContain('colours[1]');
    expect(paths).not.toContain('colours[2]');
    expect(paths).toContain('accessories[0]');
    expect(paths).toContain('accessories[0].name');
    expect(paths).not.toContain('accessories[1].name');
    expect(paths).not.toContain('extra');
  });

  test('a sentence about what the form has no field for is given back for the top of the form', () => {
    const { errors } = propertyErrorsOf(recordedRefusal().violations);
    const values = { colours: ['Black', null], accessories: [{}] };

    expect(errorsWithoutField(errors, catalogue, values)).toEqual([
      "Property at path: 'extra' is not defined by its managed type",
    ]);
  });

  test('a sentence about an entry that is no longer there has no field either', () => {
    const errors = { 'colours[1]': 'Name the colour' };

    expect(errorsWithoutField(errors, catalogue, { colours: ['Black'] })).toEqual([
      'Name the colour',
    ]);
  });
});

function named(properties: PropertyDefinition[], name: string): PropertyDefinition {
  const property = properties.find((candidate) => candidate.name === name);
  if (!property) throw new Error(`The recorded definition has no property ${name}`);
  return property;
}

function propertiesIn(properties: PropertyDefinition[], group: string): PropertyDefinition[] {
  return named(properties, group).properties ?? [];
}
