'use client';

import { listAuctioneerCandidates, type Auctioneer } from '@oxneer/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { api } from '@/lib/api';

import { candidatePhrasesOf } from '../_lib/wizard/auctioneers';

/** Everything read about who can be named; read again after a save refused one of the named. */
export const AUCTIONEER_CANDIDATES_KEY = ['auctions', 'auctioneer-candidates'] as const;

const NOBODY: Auctioneer[] = [];
/** Who can be named changes when an administrator changes an account: not kept for long. */
const FRESH_FOR_MS = 30_000;

export interface AuctioneerCandidates {
  /** The users who can be named and match what was typed. */
  candidates: Auctioneer[];
  /** The first answer, or the answer to what was just typed, is on its way. */
  isSearching: boolean;
  /** The search failed: the backend's problem, to say in the list. */
  problem: unknown;
  /** Reads them again: after a save was refused for someone who can no longer be named. */
  readAgain: () => void;
}

/** The users who can be named as auctioneers, searched as the person types. */
export function useAuctioneerCandidates(typed: string, enabled = true): AuctioneerCandidates {
  const settled = useDebouncedValue(typed, 300);
  const phrases = candidatePhrasesOf(settled);
  const search = useQuery({
    queryKey: [...AUCTIONEER_CANDIDATES_KEY, phrases] as const,
    queryFn: () => listAuctioneerCandidates(api, phrases),
    staleTime: FRESH_FOR_MS,
    placeholderData: keepPreviousData,
    enabled,
  });

  return {
    candidates: search.data ?? NOBODY,
    isSearching: search.isFetching || settled !== typed,
    problem: search.isError ? search.error : null,
    readAgain: () => void search.refetch(),
  };
}
