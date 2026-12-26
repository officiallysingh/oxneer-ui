/** What the screens of states, cities and areas read from the backend. Every key starts with `locations`. */
import { listAreas, listAreasOfCity, listCities, listCitiesOfState, listStates } from '@oxneer/api';
import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { POLL } from '@/lib/polling';

import type { LocationPageQuery } from '../_lib/location-search';

export const locationQueries = {
  /** Everything read about states, cities and areas: what a change of one invalidates. */
  all: ['locations'] as const,
  /** Every state. Read again every 30 seconds: other administrators change them. */
  states: () =>
    queryOptions({
      queryKey: ['locations', 'states'] as const,
      queryFn: () => listStates(api),
      refetchInterval: POLL.adminList,
    }),
  /** The cities of one state, read when its row opens. */
  citiesOfState: (stateId: string) =>
    queryOptions({
      queryKey: ['locations', 'cities', 'of-state', stateId] as const,
      queryFn: () => listCitiesOfState(api, stateId),
    }),
  /** The areas of one city, read when its row opens. A large city has some hundreds. */
  areasOfCity: (cityId: string) =>
    queryOptions({
      queryKey: ['locations', 'areas', 'of-city', cityId] as const,
      queryFn: () => listAreasOfCity(api, cityId),
    }),
  /** One page of all cities. While another page or search loads, the rows before stay. */
  cities: (query: LocationPageQuery) =>
    queryOptions({
      queryKey: ['locations', 'cities', 'page', query] as const,
      queryFn: () => listCities(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
  /** One page of all areas. */
  areas: (query: LocationPageQuery) =>
    queryOptions({
      queryKey: ['locations', 'areas', 'page', query] as const,
      queryFn: () => listAreas(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList,
    }),
};

/**
 * Reads everything about locations again, after a change or when the person asks for it. What is
 * being read at that moment is dropped first: an invalidation alone lets a list's first read run
 * on, and one begun before the change would put the rows of before it on the screen.
 */
export async function readLocationsAgain(queryClient: QueryClient): Promise<void> {
  await queryClient.cancelQueries({ queryKey: locationQueries.all });
  await queryClient.invalidateQueries({ queryKey: locationQueries.all });
}
