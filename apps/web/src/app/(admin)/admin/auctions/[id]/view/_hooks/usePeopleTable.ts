'use client';

import { useState } from 'react';
import type { Auction, Participant } from '@oxneer/api';
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { useSession } from '@/hooks/useSession';
import { statusNameOf } from '@/lib/auction/status';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';
import { P } from '@/lib/permissions';

import {
  QUEUES,
  filtersOfQueue,
  toParticipantQuery,
  type PeopleFilters,
  type QueueId,
} from '../_lib/people-filters';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_SORT,
  participantsListQuery,
  type PeopleSort,
} from '../_lib/people-list';
import { isSetupFrozen, participantsStillMove } from '../_lib/people';
import { participantQueries } from './participantQueries';

/** The participants each tab above the list stands for. A count that is not read has none. */
export type QueueCounts = Partial<Record<QueueId, number>>;

const NO_PARTICIPANTS: Participant[] = [];

function countsByQueue(counts: UseQueryResult<number>[]): QueueCounts {
  return Object.fromEntries(QUEUES.map((queue, index) => [queue.id, counts[index]?.data]));
}

/**
 * The participants of the auction for the filters: the page, the order, the rows, the counts of
 * the two queues and the auction's steps. Rows and counts are read again every 30 seconds while
 * the auction can still change, so a step someone submits shows without a reload.
 */
export function usePeopleTable(auction: Auction, filters: PeopleFilters) {
  const queryClient = useQueryClient();
  const { viewer } = useSession();
  const auctionId = auction.id;
  const status = statusNameOf(auction.status);
  const canStillChange = participantsStillMove(status);

  const [sort, setSort] = useState<PeopleSort>(DEFAULT_SORT);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  // Other filters, another order or another page size are another list: it begins at its first page.
  const { pageIndex, setPageIndex } = usePageOf(JSON.stringify([filters, sort, pageSize]));

  const list = useQuery(
    participantQueries.list(
      auctionId,
      participantsListQuery({ filters, sort, pageIndex, pageSize }),
      canStillChange,
    ),
  );
  const counts = useQueries({
    queries: QUEUES.map((queue) =>
      participantQueries.count(
        auctionId,
        toParticipantQuery(filtersOfQueue(queue.id)),
        canStillChange,
      ),
    ),
    combine: countsByQueue,
  });
  // Which steps must be done is the auction's setup: read only by who may read it.
  const steps = useQuery({
    ...participantQueries.steps(auctionId, isSetupFrozen(status)),
    enabled: viewer.can(P.auctionWorkflow.read),
  });

  const page = list.data;
  const isOfAnotherList = list.isPlaceholderData;
  // The page shown is gone, its last participants removed elsewhere: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }

  return {
    participants: page?.content ?? NO_PARTICIPANTS,
    /** The auction's steps; undefined while they are not read, and for who may not read them. */
    steps: steps.data,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    counts,
    /** Names the rows on the screen: this page of this list. */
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
    /** Reads everything about the auction's participants again: the rows and the counts. */
    refresh: () => queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) }),
  };
}
