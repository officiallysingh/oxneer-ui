/**
 * Pages. Every list call takes `page` (from 0), `size` and `sort` (`username,asc`) and answers
 * `{ content, page }`. These helpers stand between that and a table.
 */
import type { PageMeta } from '@oxneer/api';

export type SortDirection = 'asc' | 'desc';

export interface Sort {
  property: string;
  direction: SortDirection;
}

/** What a list screen holds about the page it shows. */
export interface PageRequest {
  /** From 0, as the backend counts. */
  pageIndex: number;
  pageSize: number;
  sort?: Sort;
}

/** The page, size and sort as the query parameters of a list call. */
export function toPageQuery({ pageIndex, pageSize, sort }: PageRequest): {
  page: number;
  size: number;
  sort?: string[];
} {
  const query = { page: pageIndex, size: pageSize };
  if (!sort) return query;
  return { ...query, sort: [`${sort.property},${sort.direction}`] };
}

/** What `DataTable` takes when the server pages (`manualPagination`). */
export function tablePagingOf(page: PageMeta): {
  pageIndex: number;
  pageCount: number;
  rowCount: number;
} {
  return {
    pageIndex: page.currentPage,
    pageCount: page.totalPages,
    rowCount: page.totalRecords,
  };
}

/** The first and last row of the page, counted from 1 over the whole list; null for an empty list. */
export function rowRangeOf(page: PageMeta): { first: number; last: number; total: number } | null {
  if (page.totalRecords === 0) return null;
  const first = page.currentPage * page.pageSize + 1;
  const last = Math.min(first + page.pageSize - 1, page.totalRecords);
  return { first, last, total: page.totalRecords };
}

/**
 * The page to show once the list has `totalRecords` rows: the same one, or the last one that
 * still has rows. A screen asks after it removed a row, which may have been the last of its page.
 */
export function pageIndexWithin(pageIndex: number, pageSize: number, totalRecords: number): number {
  const lastPageIndex = Math.max(0, Math.ceil(totalRecords / pageSize) - 1);
  return Math.min(Math.max(0, pageIndex), lastPageIndex);
}
