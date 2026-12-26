'use client';

import { useMemo, useState } from 'react';
import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import {
  hasFilters,
  NO_FILTERS,
  toVisibleAuctionQuery,
  type AuctionBrowse,
  type AuctionPreview,
  type BrowseFilters,
} from '@/components/common/auction/browse-filters';
import { usePageOf } from '@/hooks/admin';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSession } from '@/hooks/useSession';
import { isBeyondLastPage, lastPageOf } from '@/lib/pages';

import { publicAuctionQueries, type Reader } from './publicAuctionQueries';

/** Three rows of cards at full width, six on a phone's one column. */
export const BROWSE_PAGE_SIZE = 12;
const PREVIEW_SIZE = 4;

const NO_AUCTIONS: Auction[] = [];

/**
 * Who the lists are read for: the person signed in, or nobody. Until the session is read that is
 * not known, and a list waits for it: read at once it would be read a second time a moment
 * later, for the person the session then names.
 */
function useReader(): { reader: Reader; isKnown: boolean } {
  const session = useSession();
  return { reader: session.user?.username ?? null, isKnown: !session.isLoading };
}

/**
 * The auctions to browse: the filters a person sets and the page they give. The text is read
 * once the person has stopped typing; every other filter at once. The page is read again while
 * a job can still move one of its auctions, so a card that goes live shows without a reload.
 */
export function useAuctionBrowse(): AuctionBrowse {
  const { reader, isKnown } = useReader();
  const [filters, setFilters] = useState<BrowseFilters>(NO_FILTERS);
  const typed = useDebouncedValue(filters.search.trim());
  const asked = useMemo(() => ({ ...filters, search: typed }), [filters, typed]);
  // Other filters are another list: it begins at its first page.
  const { pageIndex, setPageIndex } = usePageOf(JSON.stringify(asked));

  const list = useQuery({
    ...publicAuctionQueries.list(toVisibleAuctionQuery(asked, pageIndex, BROWSE_PAGE_SIZE), reader),
    enabled: isKnown,
  });

  const page = list.data;
  const isOfAnotherList = list.isPlaceholderData;
  // The page shown is gone, its last auctions ended: turn to the last page there is.
  if (page && !isOfAnotherList && isBeyondLastPage(page, pageIndex)) {
    setPageIndex(lastPageOf(page));
  }

  return {
    filters,
    isFiltered: hasFilters(filters),
    changeFilters: (change) => setFilters((before) => ({ ...before, ...change })),
    clearFilters: () => setFilters(NO_FILTERS),
    auctions: page?.content ?? NO_AUCTIONS,
    totalRecords: page?.page.totalRecords ?? 0,
    totalPages: page?.page.totalPages ?? 0,
    pageIndex,
    setPageIndex,
    // Cards of another list that are none tell nothing about this one: it is still loading.
    isLoading: list.isPending || (isOfAnotherList && page?.content.length === 0),
    problem: list.error,
    hasCardsReadBefore: page !== undefined,
    readAgain: () => void list.refetch(),
  };
}

/** The first few auctions of the list, for the panel beside the page's headline. */
export function useAuctionPreview(): AuctionPreview {
  const { reader, isKnown } = useReader();
  const list = useQuery({
    ...publicAuctionQueries.list({ page: 0, size: PREVIEW_SIZE }, reader),
    enabled: isKnown,
  });

  return {
    auctions: list.data?.content ?? NO_AUCTIONS,
    totalRecords: list.data?.page.totalRecords ?? 0,
    isLoading: list.isPending,
    failed: list.isError && list.data === undefined,
  };
}
