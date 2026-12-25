import { keepingTyped, typedKeysOf } from '../typed';

const SAVED = { title: 'Watch', tags: ['old'], auctioneers: [{ username: 'kiran.shah' }] };

describe('what a person typed, on top of a newer read', () => {
  test('nothing typed: every value is the one read', () => {
    const read = { title: 'Watch, boxed', tags: ['old', 'new'], auctioneers: [] };

    expect(typedKeysOf(SAVED, SAVED)).toEqual([]);
    expect(keepingTyped(SAVED, SAVED, read)).toEqual(read);
  });

  test('a typed value stays; what was not touched is the one read', () => {
    const typed = { ...SAVED, title: 'Vintage watch' };
    const read = { title: 'Watch, boxed', tags: ['old', 'new'], auctioneers: [] };

    expect(typedKeysOf(typed, SAVED)).toEqual(['title']);
    expect(keepingTyped(typed, SAVED, read)).toEqual({
      title: 'Vintage watch',
      tags: ['old', 'new'],
      auctioneers: [],
    });
  });

  test('a list counts as typed when its entries differ, not when it is another list of the same', () => {
    const typed = { ...SAVED, tags: ['old'], auctioneers: [{ username: 'asha.rao' }] };

    expect(typedKeysOf(typed, SAVED)).toEqual(['auctioneers']);
  });
});
