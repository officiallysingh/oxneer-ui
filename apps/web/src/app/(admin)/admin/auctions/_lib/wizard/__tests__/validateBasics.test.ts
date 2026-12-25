import { initialWizardState, type BasicsState } from '../types';
import { validateBasics } from '../validation';

const complete: BasicsState = {
  ...initialWizardState.basics,
  title: 'Vintage watch',
  description: 'A watch from 1962',
  referenceId: 'REF-1',
  unitName: 'Watch',
  openingPrice: '10000',
  items: [{ id: 'listing-1', name: 'Watch', quantity: '1' }],
};

describe('the Basics screen’s own checks', () => {
  test('a complete screen has nothing to say', () => {
    expect(validateBasics(complete)).toEqual({});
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
