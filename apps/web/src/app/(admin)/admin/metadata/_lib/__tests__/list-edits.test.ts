import { movedBy, removedAt, replacedAt } from '../list-edits';
import { fieldIdOf, fieldTrailOf } from '../places';
import { shortTypeLabel } from '../rule-labels';
import { emptyProperty, nameFromLabel, propertyWithDataType } from '../property-draft';

const letters = ['a', 'b', 'c'];

test('an item is replaced, removed and moved without changing the list given', () => {
  expect(replacedAt(letters, 1, 'x')).toEqual(['a', 'x', 'c']);
  expect(removedAt(letters, 0)).toEqual(['b', 'c']);
  expect(movedBy(letters, 0, 1)).toEqual(['b', 'a', 'c']);
  expect(movedBy(letters, 2, -1)).toEqual(['a', 'c', 'b']);
  expect(letters).toEqual(['a', 'b', 'c']);
});

test('the first item does not move up and the last not down', () => {
  expect(movedBy(letters, 0, -1)).toEqual(letters);
  expect(movedBy(letters, 2, 1)).toEqual(letters);
});

test('a name is made of a label: its words joined, starting with a letter', () => {
  expect(nameFromLabel('Size (inches)')).toBe('sizeInches');
  expect(nameFromLabel('  GST number ')).toBe('gstNumber');
  expect(nameFromLabel('2nd owner')).toBe('ndOwner');
  expect(nameFromLabel('Écran')).toBe('cran');
  expect(nameFromLabel('***')).toBe('');
});

test('a place is named by the fields it lies in, and has the id of its field', () => {
  const size = { ...emptyProperty(), name: 'size', label: 'Size' };
  const display = {
    ...propertyWithDataType({ ...emptyProperty(), label: 'Display' }, 'GROUP'),
    properties: [size],
  };
  const list = propertyWithDataType({ ...emptyProperty(), name: 'accessories' }, 'LIST');
  const accessories = { ...list, items: { ...list.items!, properties: [{ ...emptyProperty() }] } };
  const drafts = [display, accessories];

  expect(fieldTrailOf(drafts, ['properties', 0, 'properties', 0, 'name'])).toBe('Display › Size');
  expect(fieldTrailOf(drafts, ['properties', 1, 'validators', 0, 'min'])).toBe('accessories');
  expect(fieldTrailOf(drafts, ['properties', 1, 'items', 'properties', 0, 'label'])).toBe(
    'accessories › Field 1',
  );
  expect(fieldTrailOf(drafts, ['properties'])).toBe('');
  expect(fieldIdOf('properties.1.items.properties.0.label')).toBe(
    'field-properties-1-items-properties-0-label',
  );
});

test('a type has one line without its example or its advice', () => {
  expect(shortTypeLabel('Exact Decimal Number, recommended for Money, Tax etc.')).toBe(
    'Exact Decimal Number',
  );
  expect(shortTypeLabel('Yes/No (True or False)')).toBe('Yes/No');
  expect(shortTypeLabel('Text')).toBe('Text');
});
