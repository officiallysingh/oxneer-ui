'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createArea, updateArea } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  areaChangeOf,
  areaCreationOf,
  areaRules,
  areaValuesOf,
  type AreaFormValues,
  type AreaTarget,
} from '../_lib/location-forms';
import { useLocationForm } from './useLocationForm';

async function save(target: AreaTarget, values: AreaFormValues): Promise<void> {
  if (target.kind === 'new')
    return void (await createArea(api, values.cityId, areaCreationOf(values)));
  const change = areaChangeOf(values, target.saved);
  if (change) await updateArea(api, target.saved.id, change);
}

/**
 * The form that adds an area or changes one. `onDone` gets the city the area was saved in, for
 * its row to open.
 */
export function useAreaForm(target: AreaTarget, onDone: (savedInCityId: string | null) => void) {
  return useLocationForm<AreaFormValues>({
    resolver: zodResolver(areaRules(target)),
    saved: areaValuesOf(target),
    changesNothing: (values) =>
      target.kind === 'saved' && areaChangeOf(values, target.saved) === null,
    send: (values) => save(target, values),
    saidWhenSaved: (values) => `${values.name} ${target.kind === 'saved' ? 'saved' : 'added'}`,
    onDone: (saved) => onDone(saved?.cityId ?? null),
  });
}
