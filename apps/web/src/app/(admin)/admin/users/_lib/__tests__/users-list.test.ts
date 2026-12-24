import type { Page, User } from '@oxneer/api';

import { EMPTY_FILTERS } from '../users-filters';
import {
  DEFAULT_SORT,
  isBeyondLastPage,
  lastPageOf,
  sortOfTable,
  tableSortOf,
  usersListQuery,
} from '../users-list';

function pageOf(users: number, totalPages: number): Page<User> {
  return {
    content: Array.from({ length: users }, (_, index) => ({ id: String(index) }) as User),
    page: { totalPages } as Page<User>['page'],
  };
}

describe('usersListQuery', () => {
  it('asks for the page, its size and the default order, and leaves out what is not set', () => {
    const query = usersListQuery({
      filters: EMPTY_FILTERS,
      sort: DEFAULT_SORT,
      pageIndex: 2,
      pageSize: 32,
    });

    expect(query).toEqual({
      page: 2,
      size: 32,
      sort: ['firstName,asc', 'lastName,asc', 'username,asc'],
    });
  });

  it.each([
    ['username', false, ['username,asc']],
    ['emailId', true, ['emailId,desc']],
    ['firstName', true, ['firstName,desc', 'lastName,asc', 'username,asc']],
    ['lastName', true, ['lastName,desc', 'firstName,asc', 'username,asc']],
  ] as const)('sorts by %s as the backend takes it', (property, descending, expected) => {
    const query = usersListQuery({
      filters: EMPTY_FILTERS,
      sort: { property, descending },
      pageIndex: 0,
      pageSize: 16,
    });

    expect(query.sort).toEqual(expected);
  });

  it.each(['username', 'emailId', 'firstName', 'lastName'] as const)(
    'ends the order by %s in a property no two users share, so that no page repeats a user',
    (property) => {
      const { sort } = usersListQuery({
        filters: EMPTY_FILTERS,
        sort: { property, descending: false },
        pageIndex: 0,
        pageSize: 16,
      });

      expect(sort?.at(-1)).toMatch(/^(username|emailId),/);
    },
  );

  it('carries the filters along', () => {
    const query = usersListQuery({
      filters: { ...EMPTY_FILTERS, phrases: ['asha'], enabled: 'false' },
      sort: { property: 'username', descending: false },
      pageIndex: 0,
      pageSize: 16,
    });

    expect(query).toEqual({
      phrases: ['asha'],
      enabled: false,
      page: 0,
      size: 16,
      sort: ['username,asc'],
    });
  });
});

describe('the order and the table headers', () => {
  it('reads the order a header asks for', () => {
    expect(sortOfTable([{ id: 'emailId', desc: true }])).toEqual({
      property: 'emailId',
      descending: true,
    });
  });

  it('falls back to the default when no header is chosen, or one the backend does not sort by', () => {
    expect(sortOfTable([])).toEqual(DEFAULT_SORT);
    expect(sortOfTable([{ id: 'status', desc: false }])).toEqual(DEFAULT_SORT);
  });

  it('shows on the headers only an order a header stands for', () => {
    expect(tableSortOf({ property: 'username', descending: false })).toEqual([
      { id: 'username', desc: false },
    ]);
    expect(tableSortOf({ property: 'firstName', descending: true })).toEqual([]);
    expect(tableSortOf(DEFAULT_SORT)).toEqual([]);
  });
});

describe('a page behind the end of the list', () => {
  it('is an empty page after the last one', () => {
    expect(isBeyondLastPage(pageOf(0, 8), 8)).toBe(true);
    expect(lastPageOf(pageOf(0, 8))).toBe(7);
  });

  it('is not a page that holds users, nor the last page itself', () => {
    expect(isBeyondLastPage(pageOf(3, 9), 8)).toBe(false);
    expect(isBeyondLastPage(pageOf(0, 9), 8)).toBe(false);
  });

  it('is not the first page of a list without users', () => {
    expect(isBeyondLastPage(pageOf(0, 0), 0)).toBe(false);
    expect(lastPageOf(pageOf(0, 0))).toBe(0);
  });
});
