'use client';

import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { missingOf, setupSectionsOf, type SetupSection, type SetupTab } from '../_lib/setup-tabs';
import { auctionViewQueries } from './auctionViewQueries';

const NOTHING: SetupSection[] = [];
const NOTHING_MISSING: string[] = [];

/**
 * What one of the three setup tabs shows: the platform's sentences for it, and, while the setup
 * can still be changed, what is missing before the auction can be published.
 */
export function useSetupTab(auction: Auction, tab: SetupTab) {
  const setup = useQuery(auctionViewQueries.setup(auction.id));
  // Once published the setup is frozen and complete: nothing is missing any more.
  const canStillChange = auction.updateAllowed === true;

  return {
    sections: setup.data ? setupSectionsOf(setup.data, tab) : NOTHING,
    missing: setup.data && canStillChange ? missingOf(setup.data) : NOTHING_MISSING,
    isLoading: setup.isPending,
    /** The read failed with nothing read before. */
    problem: setup.isError && !setup.data ? setup.error : null,
    /** A later read failed: what shows is what was read before. */
    isStale: setup.isError && Boolean(setup.data),
    readAgain: () => void setup.refetch(),
  };
}

export type SetupTabState = ReturnType<typeof useSetupTab>;
