import type { Component } from '@oxneer/api';

import { emptyProperty, type PropertyDraft } from '../../../_lib/property-draft';
import {
  componentChangeOf,
  componentCreationOf,
  componentRules,
  componentValuesOf,
  NEW_COMPONENT,
  type ComponentFormValues,
} from '../component-form';

const field = (name: string): PropertyDraft => ({ ...emptyProperty(), name, label: name });

const valid: ComponentFormValues = {
  name: 'Dimensions',
  description: 'Length, width and height',
  tags: ['size'],
  properties: [field('length')],
};

/** The first message of each refused place: the one the form shows. */
function refusals(values: ComponentFormValues, saved = NEW_COMPONENT) {
  const byPlace: Record<string, string> = {};
  for (const issue of componentRules(saved).safeParse(values).error?.issues ?? []) {
    byPlace[issue.path.join('.')] ??= issue.message;
  }
  return byPlace;
}

describe('the rules of a component', () => {
  test('a component with a name and a field can be saved; the description and the tags are optional', () => {
    expect(refusals(valid)).toEqual({});
    expect(refusals({ ...valid, description: '  ', tags: [] })).toEqual({});
  });

  test('a name takes 3 to 50 characters, a description 5 to 255', () => {
    expect(refusals({ ...valid, name: ' ' })).toEqual({ name: 'Enter a name' });
    expect(refusals({ ...valid, name: 'ab' })).toEqual({ name: 'At least 3 characters' });
    expect(refusals({ ...valid, name: 'a'.repeat(51) })).toEqual({ name: '50 characters at most' });
    expect(refusals({ ...valid, description: 'abcd' })).toEqual({
      description: 'At least 5 characters',
    });
    expect(refusals({ ...valid, description: 'a'.repeat(256) })).toEqual({
      description: '255 characters at most',
    });
  });

  test('a saved description can be replaced, not removed', () => {
    expect(refusals({ ...valid, description: '' }, valid)).toEqual({
      description: 'A description can be replaced, not removed',
    });
  });

  test('at most 5 tags, each 2 to 10 letters or digits in words', () => {
    expect(
      refusals({ ...valid, tags: ['a', 'two  spaces', 'good tag', 'far too long a tag'] }),
    ).toEqual({
      tags: '“a”, “two  spaces” and “far too long a tag” cannot be tags: a tag takes 2 to 10 letters or digits, its words one space apart',
    });
    expect(refusals({ ...valid, tags: ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'] })).toEqual({
      tags: '5 tags at most',
    });
  });

  test('a component needs a field, and each field is checked at its place', () => {
    expect(refusals({ ...valid, properties: [] })).toEqual({
      properties: 'Add at least one field',
    });
    expect(refusals({ ...valid, properties: [field('length'), field('')] })).toEqual({
      'properties.1.name': 'Enter a name',
      'properties.1.label': 'Enter a label',
    });
  });
});

describe('what is sent', () => {
  test('a creation leaves out a description and tags that are empty', () => {
    expect(componentCreationOf({ ...valid, description: '', tags: [] })).toEqual({
      name: 'Dimensions',
      properties: [{ name: 'length', label: 'length', dataType: 'STRING' }],
    });
    expect(componentCreationOf(valid)).toMatchObject({
      description: 'Length, width and height',
      tags: ['size'],
    });
  });

  test('a change sends only what was changed', () => {
    expect(componentChangeOf({ ...valid, name: 'Sizes' }, ['name'])).toEqual({ name: 'Sizes' });
    expect(componentChangeOf(valid, ['description', 'properties'])).toEqual({
      description: 'Length, width and height',
      properties: [{ name: 'length', label: 'length', dataType: 'STRING' }],
    });
  });

  test('the tags are removed by sending the name with them, since the backend refuses them alone', () => {
    expect(componentChangeOf({ ...valid, tags: [] }, ['tags'])).toEqual({
      tags: [],
      name: 'Dimensions',
    });
    expect(componentChangeOf({ ...valid, tags: ['kg'] }, ['tags'])).toEqual({ tags: ['kg'] });
  });
});

test('a component read from the backend fills the form', () => {
  const component: Component = {
    id: 'c1',
    name: 'Dimensions',
    description: null,
    tags: ['size'],
    properties: [{ name: 'length', label: 'Length', dataType: { INTEGER: 'Whole Number' } }],
  };

  expect(componentValuesOf(component)).toMatchObject({
    name: 'Dimensions',
    description: '',
    tags: ['size'],
    properties: [{ name: 'length', label: 'Length', dataType: 'INTEGER' }],
  });
});
