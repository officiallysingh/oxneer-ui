'use client';

import { useMemo, useState } from 'react';
import type { Area, City, Page } from '@oxneer/api';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import { areaRowOf, cityRowOf } from '../_lib/location-rows';
import { LOCATIONS_PAGE_SIZE, locationPageQuery } from '../_lib/location-search';
import { locationQueries, readLocationsAgain } from './locationQueries';

/** What is typed into the search, and the page of what it finds. Another search begins at its first page. */
function useLocationSearch() {
  const [search, setSearch] = useState('');
  const searched = useDebouncedValue(search.trim());
  const { pageIndex, setPageIndex } = usePageOf(searched);

  return {
    search,
    setSearch,
    /** What the rows on the screen were searched with: the typing, once it rests. */
    searched,
    pageIndex,
    setPageIndex,
    query: locationPageQuery(searched, pageIndex),
  };
}

/** A page the backend answered, as the list shows it. */
function usePageRows<Item, Row>(
  search: ReturnType<typeof useLocationSearch>,
  read: UseQueryResult<Page<Item>>,
  rowOf: (item: Item) => Row,
) {
  const queryClient = useQueryClient();
  const page = read.data;
  const isOfAnotherList = read.isPlaceholderData;
  // The page shown is gone, its last rows deleted: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, search.pageIndex)) {
    search.setPageIndex(lastPageOf(page));
  }
  const rows = useMemo(() => (page?.content ?? []).map(rowOf), [page, rowOf]);

  return {
    ...search,
    rows,
    pageSize: LOCATIONS_PAGE_SIZE,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    // Rows of another search that are none tell nothing about this one: it is still loading.
    isLoading: read.isPending || (isOfAnotherList && page?.content.length === 0),
    isReading: read.isFetching,
    /** Why the last read failed. The rows read before, if any, stay. */
    problem: read.error,
    refresh: () => void readLocationsAgain(queryClient),
  };
}

const cityOfPage = (city: City) => cityRowOf(city);
const areaOfPage = (area: Area) => areaRowOf(area);

/** All cities, a page at a time, each with its state; searched by the words of their names. */
export function useCitiesPage() {
  const search = useLocationSearch();
  return usePageRows(search, useQuery(locationQueries.cities(search.query)), cityOfPage);
}

/** All areas, a page at a time, each with its city and state; searched by name and PIN code. */
export function useAreasPage() {
  const search = useLocationSearch();
  return usePageRows(search, useQuery(locationQueries.areas(search.query)), areaOfPage);
}

export type CitiesPage = ReturnType<typeof useCitiesPage>;
export type AreasPage = ReturnType<typeof useAreasPage>;
