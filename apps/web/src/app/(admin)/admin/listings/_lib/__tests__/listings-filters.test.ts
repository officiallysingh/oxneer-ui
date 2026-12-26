import {
  EMPTY_LISTINGS_FILTERS,
  hasAnyFilter,
  listingsFiltersToSearchParams,
  parseListingsFilters,
  toListingQuery,
  type ListingsFilters,
} from '../listings-filters';
import { listingsCountQuery, listingsListQuery } from '../listings-list';

const filtered: ListingsFilters = {
  phrases: ['phone', 'red'],
  stock: 'none',
  categories: ['c1'],
  subCategories: ['s1', 's2'],
};

describe('the filters in the address', () => {
  test('are written and read back as they were', () => {
    const params = listingsFiltersToSearchParams(filtered);

    expect(params.toString()).toBe(
      'phrases=phone&phrases=red&stock=none&categories=c1&subCategories=s1&subCategories=s2',
    );
    expect(parseListingsFilters(params)).toEqual(filtered);
  });

  test('no filter writes nothing, and an unknown stock reads as all', () => {
    expect(listingsFiltersToSearchParams(EMPTY_LISTINGS_FILTERS).toString()).toBe('');
    expect(parseListingsFilters(new URLSearchParams('stock=sold'))).toEqual(EMPTY_LISTINGS_FILTERS);
  });

  test('more phrases than the backend takes are cut, not sent to be refused', () => {
    const params = new URLSearchParams(
      'phrases=a&phrases=b&phrases=c&phrases=d&phrases=e&phrases=f',
    );

    expect(parseListingsFilters(params).phrases).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  test('a phrase longer than the backend takes is cut, and an empty one is left out', () => {
    const params = new URLSearchParams(`phrases=${'x'.repeat(101)}&phrases=&phrases=red`);

    expect(parseListingsFilters(params).phrases).toEqual(['x'.repeat(100), 'red']);
  });
});

describe('what the backend is asked', () => {
  test('a filter that is not set is left out', () => {
    expect(toListingQuery(EMPTY_LISTINGS_FILTERS)).toEqual({});
    expect(hasAnyFilter(EMPTY_LISTINGS_FILTERS)).toBe(false);
  });

  test('the tabs ask for listings with free stock, or without', () => {
    expect(toListingQuery({ ...EMPTY_LISTINGS_FILTERS, stock: 'free' })).toEqual({
      available: true,
    });
    expect(toListingQuery(filtered)).toEqual({
      phrases: ['phone', 'red'],
      available: false,
      categories: ['c1'],
      subCategories: ['s1', 's2'],
    });
    expect(hasAnyFilter(filtered)).toBe(true);
  });

  test('the list is a page of twenty by name, the count the smallest page there is', () => {
    expect(listingsListQuery(EMPTY_LISTINGS_FILTERS, 3)).toEqual({
      page: 3,
      size: 20,
      sort: ['name,asc'],
    });
    expect(listingsCountQuery({ ...EMPTY_LISTINGS_FILTERS, stock: 'free' })).toEqual({
      available: true,
      page: 0,
      size: 1,
    });
  });
});
