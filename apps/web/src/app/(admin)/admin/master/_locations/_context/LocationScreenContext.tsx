'use client';

import { createContext, use, type ReactNode } from 'react';

import { useOpenRows, type OpenRows } from '../../_hooks/useOpenRows';
import { useDialogTarget, type DialogTarget } from '../../_hooks/useDialogTarget';
import {
  useLocationActionStates,
  type LocationActionStates,
} from '../_hooks/useLocationActionStates';
import type { Deleting } from '../_lib/location-actions';
import type { AreaTarget, CityTarget, StateTarget } from '../_lib/location-forms';

/** What every row and every dialog of a locations screen shares. */
export interface LocationScreenState {
  /** What the signed-in user may do; a reader gets rows with no button but the toggle. */
  actions: LocationActionStates;
  /** The states and cities that are opened onto what lies in them. */
  openRows: OpenRows;
  stateForm: DialogTarget<StateTarget>;
  cityForm: DialogTarget<CityTarget>;
  areaForm: DialogTarget<AreaTarget>;
  deleting: DialogTarget<Deleting>;
}

const LocationScreenContext = createContext<LocationScreenState | null>(null);

/** Holds what a screen of states, cities or areas has open: rows, a form, a delete confirmation. */
export function LocationScreenProvider({ children }: { children: ReactNode }) {
  const state: LocationScreenState = {
    actions: useLocationActionStates(),
    openRows: useOpenRows(),
    stateForm: useDialogTarget<StateTarget>(),
    cityForm: useDialogTarget<CityTarget>(),
    areaForm: useDialogTarget<AreaTarget>(),
    deleting: useDialogTarget<Deleting>(),
  };

  return <LocationScreenContext value={state}>{children}</LocationScreenContext>;
}

export function useLocationScreen(): LocationScreenState {
  const state = use(LocationScreenContext);
  if (!state) throw new Error('useLocationScreen must be used inside a LocationScreenProvider');
  return state;
}
