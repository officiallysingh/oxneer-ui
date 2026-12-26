import { LOCATIONS_PAGE_SIZE, locationPageQuery, phrasesOf } from '../location-search';

test('each word typed is a phrase of its own: the backend finds what holds them all', () => {
  expect(phrasesOf('  airport   pune ')).toEqual(['airport', 'pune']);
  expect(phrasesOf('')).toEqual([]);
});

test('a page is asked for by name; a search that is empty sends no phrases', () => {
  expect(locationPageQuery('', 0)).toEqual({
    page: 0,
    size: LOCATIONS_PAGE_SIZE,
    sort: ['name,asc'],
  });
  expect(locationPageQuery('pune 411', 3)).toEqual({
    phrases: ['pune', '411'],
    page: 3,
    size: LOCATIONS_PAGE_SIZE,
    sort: ['name,asc'],
  });
});
