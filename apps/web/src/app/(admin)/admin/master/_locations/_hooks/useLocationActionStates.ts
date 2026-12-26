'use client';

import { useSession } from '@/hooks/useSession';

import { areaActions, cityActions, mayAdd, stateActions } from '../_lib/location-actions';

/** What the signed-in user may do to states, cities and areas: the feature's table, asked for the viewer. */
export function useLocationActionStates() {
  const { viewer } = useSession();
  return {
    mayAdd: mayAdd(viewer),
    ofState: stateActions(viewer),
    ofCity: cityActions(viewer),
    ofArea: areaActions(viewer),
  };
}

export type LocationActionStates = ReturnType<typeof useLocationActionStates>;
