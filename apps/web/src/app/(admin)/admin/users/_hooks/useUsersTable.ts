'use client';

import { useState } from 'react';
import type { User } from '@oxneer/api';
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import {
  applyStatusTab,
  EMPTY_FILTERS,
  STATUS_TABS,
  toUserQuery,
  type StatusTabId,
  type UsersFilters,
} from '../_lib/users-filters';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_SORT,
  isBeyondLastPage,
  lastPageOf,
  usersListQuery,
  type UsersSort,
} from '../_lib/users-list';
import { userQueries } from './userQueries';

/** The users each status tab stands for, in all of the list. A tab whose count is not read has none. */
export type StatusCounts = Partial<Record<StatusTabId, number>>;

const NO_USERS: User[] = [];

const COUNT_OF_EACH_TAB = STATUS_TABS.map((tab) =>
  userQueries.count(toUserQuery(applyStatusTab(EMPTY_FILTERS, tab.id))),
);

function countsByTab(counts: UseQueryResult<number>[]): StatusCounts {
  return Object.fromEntries(STATUS_TABS.map((tab, index) => [tab.id, counts[index]?.data]));
}

/**
 * The users list for the filters: its page, its order, the rows and the tabs' counts. The rows
 * are read again every 30 seconds, so what another administrator changes shows without a reload.
 */
export function useUsersTable(filters: UsersFilters) {
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<UsersSort>(DEFAULT_SORT);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [turnedTo, setTurnedTo] = useState({ list: '', pageIndex: 0 });

  // A page number belongs to the list it was turned in: other filters, another order or another
  // page size begin at the first page.
  const listKey = JSON.stringify([filters, sort, pageSize]);
  const pageIndex = turnedTo.list === listKey ? turnedTo.pageIndex : 0;
  const setPageIndex = (next: number) => setTurnedTo({ list: listKey, pageIndex: next });

  const list = useQuery(userQueries.list(usersListQuery({ filters, sort, pageIndex, pageSize })));
  const counts = useQueries({ queries: COUNT_OF_EACH_TAB, combine: countsByTab });

  const page = list.data;
  const isOfAnotherList = list.isPlaceholderData;
  // The page shown is gone, its last users deleted elsewhere: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }

  return {
    users: page?.content ?? NO_USERS,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    counts,
    /** Names the rows on the screen: this page of this list. */
    pageKey: `${listKey}/${pageIndex}`,
    pageIndex,
    setPageIndex,
    pageSize,
    setPageSize,
    sort,
    setSort,
    // Rows of another list that are none tell nothing about this one: it is still loading.
    isLoading: list.isPending || (isOfAnotherList && page?.content.length === 0),
    isReading: list.isFetching,
    /** Why the last read failed. The rows read before, if any, stay. */
    problem: list.error,
    /** Reads everything about users again: the rows, the counts, an open user. */
    refresh: () => queryClient.invalidateQueries({ queryKey: userQueries.all }),
  };
}

export type UsersTable = ReturnType<typeof useUsersTable>;
