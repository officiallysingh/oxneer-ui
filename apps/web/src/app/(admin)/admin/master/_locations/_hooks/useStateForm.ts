'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createState, updateState } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  stateChangeOf,
  stateCreationOf,
  stateRules,
  stateValuesOf,
  type StateFormValues,
  type StateTarget,
} from '../_lib/location-forms';
import type { StateRow } from '../_lib/location-rows';
import { useLocationForm } from './useLocationForm';

const changeOf = (target: StateTarget, values: StateFormValues) =>
  target.kind === 'saved' ? stateChangeOf(values, target.saved) : null;

/** The form that adds a state or changes one. `states` are all of them: the codes and names that are taken. */
export function useStateForm(target: StateTarget, states: readonly StateRow[], onDone: () => void) {
  return useLocationForm<StateFormValues>({
    resolver: zodResolver(stateRules(target, states)),
    saved: stateValuesOf(target),
    changesNothing: (values) => {
      const change = changeOf(target, values);
      return change !== null && Object.keys(change).length === 0;
    },
    send: (values) =>
      target.kind === 'saved'
        ? updateState(api, target.saved.id, stateChangeOf(values, target.saved))
        : createState(api, stateCreationOf(values)),
    saidWhenSaved: (values) => `${values.name} ${target.kind === 'saved' ? 'saved' : 'added'}`,
    onDone,
    // The only thing the backend keeps unique of a state is its code.
    conflict: { field: 'code', message: 'Another state has this code' },
  });
}
