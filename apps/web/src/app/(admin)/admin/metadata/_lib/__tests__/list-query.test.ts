import { BY_NAME, pageQueryOf, phrasesOf, TEMPLATES_PAGE_SIZE } from '../list-query';

test('each word typed is a phrase of its own; a search that is empty sends none', () => {
  expect(phrasesOf('  packed   item ')).toEqual(['packed', 'item']);
  expect(pageQueryOf('', 2)).toEqual({ page: 2, size: TEMPLATES_PAGE_SIZE, sort: BY_NAME });
});

test('no more phrases and no longer ones are sent than the backend takes: more is answered 400', () => {
  expect(pageQueryOf('length width height of a packed item', 0).phrases).toEqual([
    'length',
    'width',
    'height',
    'of',
    'a',
  ]);
  expect(phrasesOf('x'.repeat(101))).toEqual(['x'.repeat(100)]);
});
