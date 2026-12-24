'use client';

import { useQueries, type UseQueryResult } from '@tanstack/react-query';

import { STATUS_TABS, type StatusTabId } from '../_lib/auctions-filters';
import { auctionQueries } from './auctionQueries';

/** The auctions each status tab stands for, among all auctions. A tab whose count is not read has none. */
export type StatusCounts = Partial<Record<StatusTabId, number>>;

// The backend has no call that counts: one auction is asked for per tab, and its total is read.
const COUNT_OF_EACH_TAB = STATUS_TABS.map((tab) => auctionQueries.count(tab.statuses));

function countsByTab(counts: UseQueryResult<number>[]): StatusCounts {
  return Object.fromEntries(STATUS_TABS.map((tab, index) => [tab.id, counts[index]?.data]));
}

/** The total of each status tab, whatever the other filters are. Read again every 30 seconds. */
export function useAuctionStatusCounts(): StatusCounts {
  return useQueries({ queries: COUNT_OF_EACH_TAB, combine: countsByTab });
}
