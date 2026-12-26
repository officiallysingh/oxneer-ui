'use client';

import type { Listing } from '@oxneer/api';
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import {
  EMPTY_LISTINGS_FILTERS,
  STOCK_TABS,
  type ListingsFilters,
  type StockTabId,
} from '../_lib/listings-filters';
import { LISTINGS_PAGE_SIZE, listingsCountQuery, listingsListQuery } from '../_lib/listings-list';
import { listingQueries, readListingsAgain } from './listingQueries';

/** The listings each tab stands for, in all of the list. A tab whose count is not read has none. */
export type StockCounts = Partial<Record<StockTabId, number>>;

const NO_LISTINGS: Listing[] = [];

const COUNT_OF_EACH_TAB = STOCK_TABS.map((tab) =>
  listingQueries.count(listingsCountQuery({ ...EMPTY_LISTINGS_FILTERS, stock: tab.id })),
);

function countsByTab(counts: UseQueryResult<number>[]): StockCounts {
  return Object.fromEntries(STOCK_TABS.map((tab, index) => [tab.id, counts[index]?.data]));
}

/** The listings list for the filters: its page, the rows and the tabs' counts. */
export function useListingsList(filters: ListingsFilters) {
  const queryClient = useQueryClient();
  // Other filters are another list: it begins at its first page.
  const { pageIndex, setPageIndex } = usePageOf(JSON.stringify(filters));
  const read = useQuery(listingQueries.list(listingsListQuery(filters, pageIndex)));
  const counts = useQueries({ queries: COUNT_OF_EACH_TAB, combine: countsByTab });

  const page = read.data;
  const isOfAnotherList = read.isPlaceholderData;
  // The page shown is gone, its last listings deleted elsewhere: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }

  return {
    listings: page?.content ?? NO_LISTINGS,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    counts,
    pageIndex,
    setPageIndex,
    pageSize: LISTINGS_PAGE_SIZE,
    // Rows of another list that are none tell nothing about this one: it is still loading.
    isLoading: read.isPending || (isOfAnotherList && page?.content.length === 0),
    isReading: read.isFetching,
    /** Why the last read failed. The rows read before, if any, stay. */
    problem: read.error,
    /** Reads everything about listings again: the rows and the counts. */
    refresh: () => void readListingsAgain(queryClient),
  };
}
