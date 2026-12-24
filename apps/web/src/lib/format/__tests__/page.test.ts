import type { Page, User } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { pageIndexWithin, rowRangeOf, tablePagingOf, toPageQuery } from '../page';

/** Two of four users: the first page of a list asked with `size=2`. */
const firstOfTwoPages = (recordedAnswer('179-users-list.json').body as Page<User>).page;
const onlyPage = (recordedAnswer('151-auctions-list-all.json').body as Page<unknown>).page;

describe('toPageQuery', () => {
  test('names the page from 0 and the size', () => {
    expect(toPageQuery({ pageIndex: 0, pageSize: 20 })).toEqual({ page: 0, size: 20 });
  });

  test('writes the sort as the backend reads it', () => {
    const query = toPageQuery({
      pageIndex: 2,
      pageSize: 50,
      sort: { property: 'username', direction: 'desc' },
    });

    expect(query).toEqual({ page: 2, size: 50, sort: ['username,desc'] });
  });
});

describe('tablePagingOf', () => {
  test('gives the table the page, the number of pages and of rows', () => {
    expect(tablePagingOf(firstOfTwoPages)).toEqual({ pageIndex: 0, pageCount: 2, rowCount: 4 });
  });
});

describe('rowRangeOf', () => {
  test('counts the rows of the first page from 1', () => {
    expect(rowRangeOf(firstOfTwoPages)).toEqual({ first: 1, last: 2, total: 4 });
  });

  test('goes on where the page before ended', () => {
    const secondPage = { ...firstOfTwoPages, currentPage: 1 };

    expect(rowRangeOf(secondPage)).toEqual({ first: 3, last: 4, total: 4 });
  });

  test('ends a page that is not full at the last row', () => {
    expect(rowRangeOf(onlyPage)).toEqual({ first: 1, last: 12, total: 12 });
  });

  test('is null for a list without rows', () => {
    const empty = { ...onlyPage, totalRecords: 0, totalPages: 0 };

    expect(rowRangeOf(empty)).toBeNull();
  });
});

describe('pageIndexWithin', () => {
  test('keeps a page that still has rows', () => {
    expect(pageIndexWithin(1, 2, 4)).toBe(1);
  });

  test('steps back when the last row of the last page is gone', () => {
    expect(pageIndexWithin(1, 2, 2)).toBe(0);
    expect(pageIndexWithin(5, 10, 31)).toBe(3);
  });

  test('is the first page of an empty list', () => {
    expect(pageIndexWithin(3, 10, 0)).toBe(0);
  });
});
