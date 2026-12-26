'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { bankQueries } from '@/components/common/bank/bankQueries';
import { POLL } from '@/lib/polling';

import { readAgain } from '../../_hooks/readAgain';

const BANKS = bankQueries.banks().queryKey;

/** Reads the banks again, here and in every bank picker: they share the one read. */
export function useReadBanksAgain() {
  const queryClient = useQueryClient();
  return () => void readAgain(queryClient, BANKS);
}

/**
 * Every bank. The backend answers them whole and takes no search, so the search is the page's.
 * A picker lets one read serve the visit; this screen is where the banks change, so it reads
 * when it opens and every 30 seconds after.
 */
export function useBanksList() {
  const read = useQuery({
    ...bankQueries.banks(),
    staleTime: 0,
    refetchInterval: POLL.adminList,
  });

  return {
    banks: read.data ?? [],
    /** Whether banks of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: read.data !== undefined,
    isLoading: read.isPending,
    isReading: read.isFetching,
    /** Why the last read failed. What was read before, if anything, stays. */
    problem: read.error,
    refresh: useReadBanksAgain(),
  };
}
