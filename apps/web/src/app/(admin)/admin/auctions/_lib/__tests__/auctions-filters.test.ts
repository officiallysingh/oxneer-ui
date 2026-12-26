import type { FilterCategory } from '@/components/common/category-options';

import { AUCTION_STATUSES } from '@/lib/auction/status';

import {
  EMPTY_FILTERS,
  filtersToSearchParams,
  hasAnyFilter,
  moreFiltersCount,
  parseFilters,
  pruneSubCategories,
  STATUS_TABS,
  subCategoryOptions,
  toAuctionQuery,
  type AuctionsFilters,
} from '../auctions-filters';

const CATEGORIES = [
  {
    id: 'vehicles',
    name: 'Vehicles',
    subCategories: [
      { id: 'cars', name: 'Cars' },
      { id: 'bikes', name: 'Bikes' },
    ],
  },
  { id: 'property', name: 'Property', subCategories: [{ id: 'land', name: 'Land' }] },
] as FilterCategory[];

describe('auctions filters', () => {
  it('round-trips every filter through the URL', () => {
    const filters: AuctionsFilters = {
      phrases: ['tractor', 'pune'],
      status: 'closed',
      categories: ['vehicles'],
      subCategories: ['cars'],
      listings: ['65f014c3e9dc326dd15edef7', '65f014c3e9dc326dd15edeb1'],
      accessibility: 'PRIVATE',
      direction: 'REVERSE',
      fromTime: '2026-11-01T10:00',
      tillTime: '2026-11-30T18:00',
    };
    expect(parseFilters(filtersToSearchParams(filters))).toEqual(filters);
  });

  it('leaves the URL empty for the default filters', () => {
    expect(filtersToSearchParams(EMPTY_FILTERS).toString()).toBe('');
  });

  it('ignores unknown values in the URL', () => {
    const parsed = parseFilters(
      new URLSearchParams('status=DRAFT&accessibility=open&direction=up'),
    );
    expect(parsed.status).toBe('all');
    expect(parsed.accessibility).toBe('any');
    expect(parsed.direction).toBe('any');
  });

  it('drops a listing id of a link that is no id: the backend would refuse the whole list', () => {
    const parsed = parseFilters(
      new URLSearchParams('listings=nope&listings=65f014c3e9dc326dd15edef7&listings=65F0'),
    );
    expect(parsed.listings).toEqual(['65f014c3e9dc326dd15edef7']);
  });

  it('sends the chosen listings by their ids, and counts them as a filter', () => {
    const filters = { ...EMPTY_FILTERS, listings: ['65f014c3e9dc326dd15edef7'] };
    expect(toAuctionQuery(filters).listings).toEqual(['65f014c3e9dc326dd15edef7']);
    expect(toAuctionQuery(EMPTY_FILTERS).listings).toBeUndefined();
    expect(hasAnyFilter(filters)).toBe(true);
  });

  it('caps search phrases at the API limit', () => {
    const params = new URLSearchParams();
    ['a', 'b', 'c', 'd', 'e', 'f'].forEach((p) => params.append('phrases', p));
    expect(parseFilters(params).phrases).toHaveLength(5);
  });

  it('sends a tab as its backend statuses and leaves "any" out', () => {
    const query = toAuctionQuery({ ...EMPTY_FILTERS, status: 'ended' });
    expect(query.statuses).toEqual(['SETTLED', 'FAILED', 'UNFULFILLED', 'CANCELLED']);
    expect(query.accessibility).toBeUndefined();
    expect(query.direction).toBeUndefined();
    expect(query.fromTime).toBeUndefined();
  });

  it('sends no status for "All", and one for the wait for a decision and for the settling', () => {
    expect(toAuctionQuery(EMPTY_FILTERS).statuses).toBeUndefined();
    expect(toAuctionQuery({ ...EMPTY_FILTERS, status: 'upcoming' }).statuses).toEqual([
      'PUBLISHED',
    ]);
    expect(toAuctionQuery({ ...EMPTY_FILTERS, status: 'closed' }).statuses).toEqual(['CLOSED']);
    expect(toAuctionQuery({ ...EMPTY_FILTERS, status: 'awarded' }).statuses).toEqual(['AWARDED']);
  });

  it('leaves out the filters that are not set, so the same list is one query', () => {
    expect(toAuctionQuery(EMPTY_FILTERS)).toEqual({});
  });

  it('has a tab for each of the backend’s ten statuses, each under one tab only', () => {
    const underATab = STATUS_TABS.flatMap((tab) => tab.statuses);
    expect([...underATab].sort()).toEqual([...AUCTION_STATUSES].sort());
  });

  it('keeps what is not published yet under "Drafts": the draft and the scheduled auction', () => {
    expect(toAuctionQuery({ ...EMPTY_FILTERS, status: 'draft' }).statuses).toEqual([
      'DRAFT',
      'SCHEDULED',
    ]);
  });

  it('opens "All" for a tab of the address that is no longer there', () => {
    expect(parseFilters(new URLSearchParams('status=scheduled')).status).toBe('all');
    expect(parseFilters(new URLSearchParams('status=cancelled')).status).toBe('all');
    expect(parseFilters(new URLSearchParams('status=upcoming')).status).toBe('upcoming');
  });

  it('names the tabs as the design brief does, in the order an auction goes through them', () => {
    expect(STATUS_TABS.map((tab) => tab.label)).toEqual([
      'All',
      'Drafts',
      'Upcoming',
      'Live',
      'Waiting for my decision',
      'Needs settling',
      'Ended',
    ]);
  });

  it('sends the start-time range as ISO instants', () => {
    const query = toAuctionQuery({ ...EMPTY_FILTERS, fromTime: '2026-11-01T10:00' });
    expect(query.fromTime).toBe(new Date('2026-11-01T10:00').toISOString());
  });

  it('counts the range as one "more" filter and the tab as a filter', () => {
    const ranged = { ...EMPTY_FILTERS, fromTime: '2026-11-01T10:00', tillTime: '2026-11-02T10:00' };
    expect(moreFiltersCount(ranged)).toBe(1);
    expect(hasAnyFilter(EMPTY_FILTERS)).toBe(false);
    expect(hasAnyFilter({ ...EMPTY_FILTERS, status: 'live' })).toBe(true);
  });

  it('offers sub-categories of the chosen categories, labelled with their category', () => {
    expect(subCategoryOptions(CATEGORIES, []).map((o) => o.value)).toEqual([
      'cars',
      'bikes',
      'land',
    ]);
    expect(subCategoryOptions(CATEGORIES, ['property'])).toEqual([
      { value: 'land', label: 'Land', sublabel: 'Property' },
    ]);
  });

  it('drops chosen sub-categories outside the chosen categories', () => {
    expect(pruneSubCategories(CATEGORIES, ['vehicles'], ['cars', 'land'])).toEqual(['cars']);
    expect(pruneSubCategories(CATEGORIES, [], ['cars', 'land'])).toEqual(['cars', 'land']);
  });
});
