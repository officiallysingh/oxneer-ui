'use client';

import { useEffect, useRef, useState } from 'react';
import type { Auction, Page } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { usePageOf } from '@/hooks/admin';
import { statusNameOf } from '@/lib/auction/status';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import { toAuctionQuery, type AuctionsFilters } from '../_lib/auctions-filters';
import { DEFAULT_SORT, toSortQuery, type AuctionsSort } from '../_lib/auctions-list';
import { auctionQueries } from './auctionQueries';

const DEFAULT_PAGE_SIZE = 16;
export const PAGE_SIZE_OPTIONS = [DEFAULT_PAGE_SIZE, 32, 64];

const NO_AUCTIONS: Auction[] = [];

/** The rows of a page and the status of each, as one text: it differs when one of them moved. */
function rowsAndStatusesOf(page: Page<Auction>): string {
  return page.content.map((auction) => `${auction.id}:${statusNameOf(auction.status)}`).join(' ');
}

/**
 * The tabs count auctions by status. When a row of the page on the screen has another status
 * than at the read before, or the page holds other auctions, the counts are read again, so that
 * the tabs do not disagree with the rows until their own next read.
 */
function useCountsFollowTheRows(pageKey: string, page: Page<Auction> | undefined) {
  const queryClient = useQueryClient();
  const seen = useRef<{ pageKey: string; rows: string } | null>(null);
  const rows = page ? rowsAndStatusesOf(page) : null;

  useEffect(() => {
    if (rows === null) return;
    const before = seen.current;
    seen.current = { pageKey, rows };
    if (before?.pageKey === pageKey && before.rows !== rows) {
      void queryClient.invalidateQueries({ queryKey: auctionQueries.counts });
    }
  }, [pageKey, rows, queryClient]);
}

/**
 * The auctions list for the filters: its page and its rows, by the latest start first or by the
 * title. The rows are read again while a job or a person can still move one of them
 * (`auctionListInterval`), so a status that changes shows without a reload.
 */
export function useAuctionsList(filters: AuctionsFilters) {
  const queryClient = useQueryClient();
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sort, setSort] = useState<AuctionsSort>(DEFAULT_SORT);
  // Other filters, another order or another page size are another list: it begins at its first page.
  const { pageIndex, setPageIndex, pageKey } = usePageOf(JSON.stringify([filters, sort, pageSize]));

  const list = useQuery(
    auctionQueries.list({
      ...toAuctionQuery(filters),
      page: pageIndex,
      size: pageSize,
      sort: toSortQuery(sort),
    }),
  );

  const page = list.data;
  const isOfAnotherList = list.isPlaceholderData;
  // The page shown is gone, its last auctions deleted elsewhere: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }
  useCountsFollowTheRows(pageKey, isOfAnotherList ? undefined : page);

  return {
    auctions: page?.content ?? NO_AUCTIONS,
    /** Whether rows of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: page !== undefined,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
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
    /** Reads everything about auctions again: the rows and the tabs' counts. */
    refresh: () => queryClient.invalidateQueries({ queryKey: auctionQueries.all }),
  };
}

export type AuctionsList = ReturnType<typeof useAuctionsList>;
