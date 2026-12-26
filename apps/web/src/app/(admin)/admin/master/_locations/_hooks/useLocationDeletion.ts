'use client';

import { deleteArea, deleteCity, deleteState } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import type { Deleting } from '../_lib/location-actions';
import { readLocationsAgain } from './locationQueries';

function send(deleting: Deleting): Promise<void> {
  switch (deleting.kind) {
    case 'state':
      return deleteState(api, deleting.row.id);
    case 'city':
      return deleteCity(api, deleting.row.id);
    case 'area':
      return deleteArea(api, deleting.row.id);
  }
}

/** Deletes a state, a city or an area. Whatever comes of it, everything is read again. */
export function useLocationDeletion() {
  const queryClient = useQueryClient();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: send });

  return async (deleting: Deleting): Promise<void> => {
    try {
      await deletion.mutateAsync(deleting);
      toast.success(`${deleting.row.name} deleted`);
    } catch (refusal) {
      tellProblem(refusal);
    } finally {
      void readLocationsAgain(queryClient);
    }
  };
}
