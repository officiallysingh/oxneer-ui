'use client';

import { useState } from 'react';
import type { Auction, Versioned } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { auctionSetupQueries } from './auctionSetupQueries';

/**
 * The auction the setup wizard opens with, read for this visit.
 *
 * What an earlier visit left in the cache is not what the auction holds now: a colleague may
 * have changed it since, and the wizard's own last save may not have been read back. Forms
 * filled from it would send their changes against values nobody saved. So the wizard waits for
 * the read. Once it is open it stays: a later read that fails takes away nothing that was typed.
 */
export function useAuctionToSetUp(auctionId: string) {
  const read = useQuery(auctionSetupQueries.auction(auctionId));
  const [opened, setOpened] = useState<Versioned<Auction> | null>(null);

  const isReadForThisVisit = read.isFetchedAfterMount && read.isSuccess && !read.isFetching;
  // Taken once, while rendering: the wizard's forms start from exactly this read.
  if (!opened && isReadForThisVisit && read.data) setOpened(read.data);

  return {
    opened,
    /** Why the auction could not be read, while the wizard is not open. */
    problem: !opened && read.isError ? read.error : null,
    readAgain: () => void read.refetch(),
  };
}
