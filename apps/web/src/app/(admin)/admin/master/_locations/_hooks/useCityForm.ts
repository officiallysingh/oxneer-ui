'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createCity, updateCity } from '@oxneer/api';
import { useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

import {
  cityChangeOf,
  cityCreationOf,
  cityRules,
  cityValuesOf,
  nameTakenIn,
  type CityFormValues,
  type CityTarget,
} from '../_lib/location-forms';
import { cityRowOf } from '../_lib/location-rows';
import { locationQueries } from './locationQueries';
import type { FieldRefusal } from '../../_hooks/useRecordForm';
import { useLocationForm } from './useLocationForm';

const TAKEN: FieldRefusal<CityFormValues> = {
  field: 'name',
  message: 'This state has a city of this name',
};

/**
 * The form that adds a city or changes one. `onDone` gets the state the city was saved in, for
 * its row to open.
 */
export function useCityForm(target: CityTarget, onDone: (savedInStateId: string | null) => void) {
  const queryClient = useQueryClient();
  const ownId = target.kind === 'saved' ? target.saved.id : null;

  /** The backend takes a second city of one name in a state (BF-50-06), so the state's cities are asked first. */
  const refusalBeforeSending = async (values: CityFormValues) => {
    try {
      const cities = await queryClient.fetchQuery(locationQueries.citiesOfState(values.stateId));
      const rows = cities.map((city) => cityRowOf(city));
      return nameTakenIn(rows, values.name, ownId) ? TAKEN : null;
    } catch {
      // Without the list nothing is known to be taken; the save itself says what is wrong.
      return null;
    }
  };

  return useLocationForm<CityFormValues>({
    resolver: zodResolver(cityRules()),
    saved: cityValuesOf(target),
    changesNothing: (values) =>
      target.kind === 'saved' && Object.keys(cityChangeOf(values, target.saved)).length === 0,
    send: (values) =>
      target.kind === 'saved'
        ? updateCity(api, target.saved.id, cityChangeOf(values, target.saved))
        : createCity(api, values.stateId, cityCreationOf(values)),
    saidWhenSaved: (values) => `${values.name} ${target.kind === 'saved' ? 'saved' : 'added'}`,
    onDone: (saved) => onDone(saved?.stateId ?? null),
    refusalBeforeSending,
  });
}
