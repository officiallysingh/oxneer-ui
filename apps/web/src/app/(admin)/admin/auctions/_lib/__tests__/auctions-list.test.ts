import {
  DEFAULT_SORT,
  isAuctionsSort,
  sortLabel,
  sortOfTable,
  tableSortOf,
  toSortQuery,
} from '../auctions-list';

describe('the order of the auctions list', () => {
  test('nobody sorted: the backend’s own order, so no parameter and no header marked', () => {
    expect(DEFAULT_SORT).toBe('latest');
    expect(toSortQuery('latest')).toBeUndefined();
    expect(tableSortOf('latest')).toEqual([]);
  });

  test('by title, as the backend takes it', () => {
    expect(toSortQuery('title,asc')).toEqual(['title,asc']);
    expect(toSortQuery('title,desc')).toEqual(['title,desc']);
  });

  test('a click on the title’s header: A to Z, then Z to A, then the default again', () => {
    expect(sortOfTable([{ id: 'title', desc: false }])).toBe('title,asc');
    expect(sortOfTable([{ id: 'title', desc: true }])).toBe('title,desc');
    expect(sortOfTable([])).toBe('latest');
  });

  test('the header shows the order the menu chose', () => {
    expect(tableSortOf('title,asc')).toEqual([{ id: 'title', desc: false }]);
    expect(tableSortOf('title,desc')).toEqual([{ id: 'title', desc: true }]);
  });

  test('a column the backend cannot sort by leaves the default', () => {
    expect(sortOfTable([{ id: 'status', desc: false }])).toBe('latest');
  });

  test('only the three orders are orders, each with its words', () => {
    expect(isAuctionsSort('title,asc')).toBe(true);
    expect(isAuctionsSort('startTime')).toBe(false);
    expect(sortLabel('latest')).toBe('Latest start first');
    expect(sortLabel('title,desc')).toBe('Title, Z to A');
  });
});
