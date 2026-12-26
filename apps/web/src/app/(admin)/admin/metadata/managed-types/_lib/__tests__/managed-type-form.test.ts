import type { ManagedTypeDetails } from '@oxneer/api';

import { emptyProperty, type PropertyDraft } from '../../../_lib/property-draft';
import type { TemplateFormValues } from '../../../_lib/template-form';
import { KINDS } from '../kinds';
import {
  copyValuesOf,
  creationOf,
  creationRules,
  detailsChangeOf,
  detailsRules,
  fieldsRules,
  propertiesOf,
} from '../managed-type-form';
import { changesOf, savedSentence, saveRule, writtenRevisionOf } from '../revisions';

const field = (name: string): PropertyDraft => ({ ...emptyProperty(), name, label: name });

const valid: TemplateFormValues = {
  name: 'Mobile phones',
  description: 'What is said of a phone',
  tags: ['phone'],
  properties: [field('brand')],
};

const phones: ManagedTypeDetails = {
  id: 't1',
  name: 'Mobile phones',
  description: 'What is said of a phone',
  type: 'CATALOGUE',
  tags: ['phone'],
  deleted: false,
  latestRevision: 2,
  properties: [{ name: 'brand', label: 'Brand', dataType: { STRING: 'Text' } }],
};

/** The first message of each refused place: the one the form shows. */
function refusals(rules: typeof creationRules | typeof detailsRules, values: unknown) {
  const byPlace: Record<string, string> = {};
  for (const issue of rules.safeParse(values).error?.issues ?? []) {
    byPlace[issue.path.join('.')] ??= issue.message;
  }
  return byPlace;
}

describe('the rules of a managed type', () => {
  test('a type with a name, a description and a field can be created; the tags are optional', () => {
    expect(refusals(creationRules, valid)).toEqual({});
    expect(refusals(creationRules, { ...valid, tags: [] })).toEqual({});
  });

  test('a type has a description, which a component need not have', () => {
    expect(refusals(creationRules, { ...valid, description: ' ' })).toEqual({
      description: 'Enter a description',
    });
    expect(refusals(detailsRules, { ...valid, description: 'abcd' })).toEqual({
      description: 'At least 5 characters',
    });
  });

  test('a type has at least one field, and each field as the backend takes it', () => {
    expect(refusals(creationRules, { ...valid, properties: [] })).toEqual({
      properties: 'Add at least one field',
    });
    expect(fieldsRules.safeParse({ properties: [field('')] }).success).toBe(false);
  });
});

describe('what a managed type sends', () => {
  test('a creation names the kind and leaves out tags there are none of', () => {
    const sent = creationOf('FORM', { ...valid, tags: [] });

    expect(sent).toMatchObject({
      name: 'Mobile phones',
      description: 'What is said of a phone',
      type: 'FORM',
    });
    expect(sent).not.toHaveProperty('tags');
    expect(sent.properties).toHaveLength(1);
  });

  test('a change of the details sends only what was changed, and never the fields', () => {
    expect(detailsChangeOf({ ...valid, description: 'Another one' }, ['description'])).toEqual({
      description: 'Another one',
    });
  });

  test('tags taken away go with the name, since the backend refuses an empty list alone', () => {
    expect(detailsChangeOf({ ...valid, tags: [] }, ['tags'])).toEqual({
      name: 'Mobile phones',
      tags: [],
    });
  });

  test('the fields go whole, with the note only when one was written', () => {
    expect(propertiesOf(valid, '  ')).not.toHaveProperty('note');
    expect(propertiesOf(valid, ' Warranty added ')).toMatchObject({ note: 'Warranty added' });
    expect(propertiesOf(valid, '').properties).toHaveLength(1);
  });
});

describe('a duplicate', () => {
  test('begins with the fields and the tags, under a name and a description of its own', () => {
    const copy = copyValuesOf(phones);

    expect(copy).toMatchObject({
      name: 'Mobile phones copy',
      description: 'What is said of a phone (copy)',
      tags: ['phone'],
    });
    expect(copy.properties.map((property) => property.name)).toEqual(['brand']);
  });

  test('keeps within the lengths the backend takes', () => {
    const copy = copyValuesOf({
      ...phones,
      name: 'n'.repeat(50),
      description: 'd'.repeat(255),
    });

    expect(copy.name).toHaveLength(50);
    expect(copy.name.endsWith(' copy')).toBe(true);
    expect(copy.description).toHaveLength(255);
    expect(refusals(creationRules, copy)).toEqual({});
  });
});

describe('where a save of the fields was written', () => {
  const words = KINDS.CATALOGUE;

  test('a revision after the latest is new', () => {
    expect(writtenRevisionOf(3, 2)).toEqual({ revision: 3, isNew: true });
    expect(savedSentence({ revision: 3, isNew: true }, words)).toBe(
      'Saved as revision 3. Listings already using this catalogue keep the revision they were saved with.',
    );
  });

  test('the latest itself was changed in place, also when the backend names none', () => {
    expect(writtenRevisionOf(2, 2)).toEqual({ revision: 2, isNew: false });
    expect(writtenRevisionOf(null, 2)).toEqual({ revision: 2, isNew: false });
    expect(savedSentence({ revision: 2, isNew: false }, words)).toBe(
      'Saved in revision 2: nothing that was saved with it had to change.',
    );
  });

  test('the rule is said before the save, with the numbers of this type', () => {
    expect(saveRule(2, KINDS.FORM)).toContain(
      'makes revision 3 once an auction step was saved with revision 2',
    );
  });

  test('a revision says what it changed, or why it lists nothing', () => {
    const revision = (number: number, changes: { path: string; type: 'ADDED' }[]) => ({
      revision: number,
      createdAt: '2026-12-26T10:00:00Z',
      note: null,
      changes,
    });

    expect(changesOf(revision(2, [{ path: 'warranty', type: 'ADDED' }]))).toBe('Added warranty');
    expect(changesOf(revision(1, []))).toBe('The first fields');
    expect(changesOf(revision(2, []))).toBe('Nothing that changes saved values');
  });
});
