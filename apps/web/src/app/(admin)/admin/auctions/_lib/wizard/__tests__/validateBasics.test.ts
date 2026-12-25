import type { Auctioneer } from '@oxneer/api';

import { initialWizardState, type BasicsState } from '../types';
import { validateBasics } from '../validation';

const KIRAN: Auctioneer = {
  username: 'kiran.shah',
  firstName: 'Kiran',
  lastName: 'Shah',
  emailId: 'kiran.shah@example.com',
  enabled: true,
  deleted: false,
};

const complete: BasicsState = {
  ...initialWizardState.basics,
  title: 'Vintage watch',
  description: 'A watch from 1962',
  referenceId: 'REF-1',
  unitName: 'Watch',
  openingPrice: '10000',
  items: [{ id: 'listing-1', name: 'Watch', quantity: '1' }],
  auctioneers: [KIRAN],
  subCategories: [
    { id: 'sub-1', name: 'Mobiles', categoryId: 'cat-1', categoryName: 'Electronics' },
  ],
};

describe('the Basics screen’s own checks', () => {
  test('a complete screen has nothing to say', () => {
    expect(validateBasics(complete)).toEqual({});
  });

  test('an auction is listed under at least one sub-category', () => {
    expect(validateBasics({ ...complete, subCategories: [] }).subCategories).toBe(
      'Choose at least one sub-category for the auction to be listed under.',
    );
  });

  test.each(['Wow, a watch!', 'Really a watch?', 'a~b lot', 'x^2 lot', 'back`tick'])(
    'the title "%s" holds a character the backend takes in no title',
    (title) => {
      expect(validateBasics({ ...complete, title }).title).toBe('A title takes none of ` ~ ! ? ^');
    },
  );

  test('a description is optional, but has 5 to 256 characters when given', () => {
    expect(validateBasics({ ...complete, description: '' })).toEqual({});
    expect(validateBasics({ ...complete, description: 'abc' }).description).toContain('at least 5');
    expect(validateBasics({ ...complete, description: 'a'.repeat(257) }).description).toContain(
      'at most 256',
    );
  });

  test('a description and a reference take none of the characters a title takes none of', () => {
    expect(validateBasics({ ...complete, description: 'What a watch!' }).description).toBe(
      'A description takes none of ` ~ ! ? ^',
    );
    expect(validateBasics({ ...complete, referenceId: 'REF~1' }).referenceId).toBe(
      'A reference takes none of ` ~ ! ? ^',
    );
    expect(validateBasics({ ...complete, description: 'A watch, boxed (1962).' })).toEqual({});
  });

  test('a saved description or reference cannot be emptied: the backend keeps it (BF-20-05)', () => {
    const errors = validateBasics({ ...complete, description: ' ', referenceId: '' }, complete);

    expect(errors.description).toBe(
      'A description can be changed but not removed once it is saved. Put a text in again.',
    );
    expect(errors.referenceId).toBe(
      'A reference can be changed but not removed once it is saved. Put a text in again.',
    );
  });

  test('an auction saved without them may stay without', () => {
    const saved = { ...complete, description: '', referenceId: '' };

    expect(validateBasics(saved, saved)).toEqual({});
  });

  test('nobody named as auctioneer: said on the picker', () => {
    expect(validateBasics({ ...complete, auctioneers: [] }).auctioneers).toMatch(
      /Name at least one auctioneer/,
    );
  });

  test('a named person deleted since: nothing to say while the list is left as it is', () => {
    const gone = { ...KIRAN, username: 'asha.rao', deleted: true };
    const saved = { ...complete, auctioneers: [KIRAN, gone] };

    expect(validateBasics(saved, saved)).toEqual({});
    expect(validateBasics({ ...saved, title: 'Another watch' }, saved)).toEqual({});
  });

  test('a tag that is none, and a start email less than five minutes ahead', () => {
    const errors = validateBasics({
      ...complete,
      tags: ['watch', 'x'],
      startEmail: 'BEFORE',
      startEmailMinutes: '2',
    });

    expect(errors.tags).toContain('"x" is no tag');
    expect(errors.startEmail).toContain('at least 5');
  });
});
