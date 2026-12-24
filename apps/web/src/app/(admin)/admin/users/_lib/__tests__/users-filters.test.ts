import {
  activeStatusTab,
  applyStatusTab,
  EMPTY_FILTERS,
  filtersToSearchParams,
  hasAnyFilter,
  MAX_PHRASES,
  parseFilters,
  STATUS_TABS,
  toUserQuery,
  type UsersFilters,
} from '../users-filters';

const SOME_FILTERS: UsersFilters = {
  phrases: ['asha', 'oxneer.test'],
  roles: ['role-1'],
  permissions: ['permission-1', 'permission-2'],
  enabled: 'false',
  credentialsExpired: 'any',
  emailIdVerified: 'true',
  mobileNoVerified: 'any',
};

describe('toUserQuery', () => {
  it('asks for nothing when no filter is set', () => {
    expect(toUserQuery(EMPTY_FILTERS)).toEqual({});
  });

  it('names each set filter as the list call takes it', () => {
    expect(toUserQuery(SOME_FILTERS)).toEqual({
      phrases: ['asha', 'oxneer.test'],
      roles: ['role-1'],
      permissions: ['permission-1', 'permission-2'],
      enabled: false,
      emailIdVerified: true,
    });
  });
});

describe('the filters in the address', () => {
  it('come back from the address as they went in', () => {
    expect(parseFilters(filtersToSearchParams(SOME_FILTERS))).toEqual(SOME_FILTERS);
  });

  it('leave an address without filters empty', () => {
    expect(filtersToSearchParams(EMPTY_FILTERS).toString()).toBe('');
    expect(parseFilters(new URLSearchParams())).toEqual(EMPTY_FILTERS);
  });

  it('take no more phrases than the backend allows, and no value it does not know', () => {
    const address = new URLSearchParams('enabled=maybe');
    ['a', 'b', 'c', 'd', 'e', 'f'].forEach((phrase) => address.append('phrases', phrase));

    const filters = parseFilters(address);

    expect(filters.phrases).toHaveLength(MAX_PHRASES);
    expect(filters.enabled).toBe('any');
  });
});

describe('the status tabs', () => {
  it.each(STATUS_TABS.map((tab) => tab.id))('"%s" is the active tab after it is applied', (id) => {
    expect(activeStatusTab(applyStatusTab(EMPTY_FILTERS, id))).toBe(id);
  });

  it('keep the search and the access filters when a tab is applied', () => {
    const filters = applyStatusTab(SOME_FILTERS, 'password-expired');

    expect(filters.phrases).toEqual(SOME_FILTERS.phrases);
    expect(filters.roles).toEqual(SOME_FILTERS.roles);
    expect(toUserQuery(filters)).toMatchObject({ credentialsExpired: true });
    expect(toUserQuery(filters).enabled).toBeUndefined();
  });

  it('show no tab as active for filters no tab stands for', () => {
    expect(activeStatusTab(SOME_FILTERS)).toBeNull();
  });

  it('count "All" as no filter', () => {
    expect(hasAnyFilter(applyStatusTab(EMPTY_FILTERS, 'all'))).toBe(false);
    expect(hasAnyFilter(applyStatusTab(EMPTY_FILTERS, 'disabled'))).toBe(true);
  });
});
