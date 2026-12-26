'use client';

import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { stateRowOf } from '../_lib/location-rows';
import { locationQueries, readLocationsAgain } from './locationQueries';

/** Every state. The backend answers them whole and takes no search, so the search is the screen's. */
export function useStatesList() {
  const queryClient = useQueryClient();
  const read = useQuery(locationQueries.states());
  const states = useMemo(() => (read.data ?? []).map((state) => stateRowOf(state)), [read.data]);

  return {
    states,
    /** Whether states of an earlier read are there to show, also when the last read failed. */
    hasRowsReadBefore: read.data !== undefined,
    isLoading: read.isPending,
    isReading: read.isFetching,
    /** Why the last read failed. What was read before, if anything, stays. */
    problem: read.error,
    /** Reads everything again: the states, and the cities and areas of the rows that are open. */
    refresh: () => void readLocationsAgain(queryClient),
  };
}

export type StatesList = ReturnType<typeof useStatesList>;
