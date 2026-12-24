import type { Page } from '@oxneer/api';

import { isBeyondLastPage, lastPageOf } from '../pages';

function pageOf(rows: number, totalPages: number): Page<unknown> {
  return {
    content: Array.from({ length: rows }, (_, index) => ({ id: String(index) })),
    page: { totalPages } as Page<unknown>['page'],
  };
}

describe('a page behind the end of the list', () => {
  it('is an empty page after the last one', () => {
    expect(isBeyondLastPage(pageOf(0, 8), 8)).toBe(true);
    expect(lastPageOf(pageOf(0, 8))).toBe(7);
  });

  it('is not a page that holds rows, nor the last page itself', () => {
    expect(isBeyondLastPage(pageOf(3, 9), 8)).toBe(false);
    expect(isBeyondLastPage(pageOf(0, 9), 8)).toBe(false);
  });

  it('is not a page that holds rows, whatever the count of pages says', () => {
    expect(isBeyondLastPage(pageOf(3, 2), 5)).toBe(false);
  });

  it('is not the first page of a list without rows', () => {
    expect(isBeyondLastPage(pageOf(0, 0), 0)).toBe(false);
    expect(lastPageOf(pageOf(0, 0))).toBe(0);
  });
});
