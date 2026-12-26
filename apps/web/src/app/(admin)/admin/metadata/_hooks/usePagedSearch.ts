'use client';

import { useState } from 'react';
import type { Page } from '@oxneer/api';
import type { UseQueryResult } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import { TEMPLATES_PAGE_SIZE } from '../_lib/list-query';

/** What is typed into a list's search, and the page turned to in what it finds. */
export function useSearchedPage() {
  const [search, setSearch] = useState('');
  const searched = useDebouncedValue(search.trim());
  // The page belongs to the search it was turned in: another search begins at its first page.
  const { pageIndex, setPageIndex } = usePageOf(searched);
  return {
    search,
    setSearch,
    /** What the rows on the screen were searched with: the typing, once it rests. */
    searched,
    pageIndex,
    setPageIndex,
  };
}

export type SearchedPage = ReturnType<typeof useSearchedPage>;

/** A list read a page at a time, as its screen needs it. */
export interface PagedList<Row> extends SearchedPage {
  rows: Row[];
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  /** Whether rows of an earlier read are there to show, also when the last read failed. */
  hasRowsReadBefore: boolean;
  isLoading: boolean;
  isReading: boolean;
  /** Why the last read failed. The rows read before, if any, stay. */
  problem: unknown;
  /** Reads the list again, for the person who asks. */
  refresh: () => void;
}

/**
 * The rows of the page that was read, for the screen. Called while a component renders: when the
 * page shown is gone, its last rows deleted, it turns to the last page there is.
 */
export function usePagedRows<Row>(
  read: UseQueryResult<Page<Row>>,
  at: SearchedPage,
  refresh: () => void,
): PagedList<Row> {
  const page = read.data;
  const isOfAnotherList = read.isPlaceholderData;
  if (page && !isOfAnotherList && isBeyondLastPage(page, at.pageIndex)) {
    at.setPageIndex(lastPageOf(page));
  }

  return {
    ...at,
    rows: page?.content ?? [],
    pageSize: TEMPLATES_PAGE_SIZE,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    hasRowsReadBefore: page !== undefined,
    // Rows of another search that are none tell nothing about this one: it is still loading.
    isLoading: read.isPending || (isOfAnotherList && page?.content.length === 0),
    isReading: read.isFetching,
    problem: read.error,
    refresh,
  };
}
