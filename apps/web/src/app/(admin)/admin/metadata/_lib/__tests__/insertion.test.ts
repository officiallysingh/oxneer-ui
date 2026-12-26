import type { PropertyDefinition } from '@oxneer/api';

import { withFieldsOf, chosenAmong } from '../insertion';
import { draftsOf } from '../property-draft';

const text = (name: string, label: string): PropertyDefinition => ({
  name,
  label,
  dataType: { STRING: 'Text' },
});

const namesOf = (drafts: { name: string }[]) => drafts.map((draft) => draft.name);

test('the fields of a component are put after those that are there, as a copy with keys of its own', () => {
  const there = draftsOf([text('brand', 'Brand')]);

  const now = withFieldsOf(there, [text('length', 'Length'), text('width', 'Width')]);

  expect(namesOf(now)).toEqual(['brand', 'length', 'width']);
  expect(now[0]).toBe(there[0]);
  expect(new Set(now.map((draft) => draft.key)).size).toBe(3);
});

test('a name that is taken gets the next free number, since no two fields share a name', () => {
  const there = draftsOf([text('length', 'Length'), text('length_2', 'Second length')]);

  const now = withFieldsOf(there, [text('length', 'Length'), text('width', 'Width')]);

  expect(namesOf(now)).toEqual(['length', 'length_2', 'length_3', 'width']);
  expect(now[2]?.label).toBe('Length');
});

test('a component put in twice is there twice, under names of its own', () => {
  const component = [text('length', 'Length')];

  const now = withFieldsOf(withFieldsOf([], component), component);

  expect(namesOf(now)).toEqual(['length', 'length_2']);
});

test('a group comes with its fields', () => {
  const size: PropertyDefinition = {
    name: 'size',
    label: 'Size',
    dataType: { GROUP: 'Group of Properties' },
    properties: [text('length', 'Length')],
  };

  const now = withFieldsOf([], [size]);

  expect(namesOf(now[0]?.properties ?? [])).toEqual(['length']);
});

describe('the component that is inserted', () => {
  const address = { id: 'c1', name: 'Address' };
  const size = { id: 'c2', name: 'Size' };

  test('is the chosen one while the list shows it', () => {
    expect(chosenAmong(address, [size, address])).toBe(address);
  });

  test('is none once a search no longer shows it: nothing is inserted that is not on the screen', () => {
    expect(chosenAmong(address, [size])).toBeNull();
    expect(chosenAmong(address, undefined)).toBeNull();
    expect(chosenAmong(null, [size])).toBeNull();
  });
});
