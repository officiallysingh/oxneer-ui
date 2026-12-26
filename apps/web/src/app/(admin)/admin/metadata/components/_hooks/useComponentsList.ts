'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import { COMPONENTS_PAGE_SIZE, componentsQuery } from '../_lib/components-list';
import { componentQueries, readComponentsAgain } from './componentQueries';

/** The components, a page at a time, searched by the words of their name, description and tags. */
export function useComponentsList() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const searched = useDebouncedValue(search.trim());
  // The page belongs to the search it was turned in: another search begins at its first page.
  const { pageIndex, setPageIndex } = usePageOf(searched);
  const read = useQuery(componentQueries.list(componentsQuery(searched, pageIndex)));

  const page = read.data;
  const isOfAnotherList = read.isPlaceholderData;
  // The page shown is gone, its last rows deleted: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }

  return {
    search,
    setSearch,
    /** What the rows on the screen were searched with: the typing, once it rests. */
    searched,
    components: page?.content ?? [],
    pageIndex,
    setPageIndex,
    pageSize: COMPONENTS_PAGE_SIZE,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    // Rows of another search that are none tell nothing about this one: it is still loading.
    isLoading: read.isPending || (isOfAnotherList && page?.content.length === 0),
    isReading: read.isFetching,
    /** Why the last read failed. The rows read before, if any, stay. */
    problem: read.error,
    refresh: () => void readComponentsAgain(queryClient),
  };
}

export type ComponentsList = ReturnType<typeof useComponentsList>;
