'use client';

import { deleteManagedType, type ManagedType } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { readManagedTypesAgain } from './managedTypeQueries';

/** Deletes a managed type. Answers whether it is gone; whatever comes of it, the list is read again. */
export function useManagedTypeDeletion() {
  const queryClient = useQueryClient();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: (id: string) => deleteManagedType(api, id) });

  return async (type: Pick<ManagedType, 'id' | 'name'>): Promise<boolean> => {
    try {
      await deletion.mutateAsync(type.id);
      toast.success(`${type.name} deleted`);
      return true;
    } catch (refusal) {
      tellProblem(refusal);
      return false;
    } finally {
      void readManagedTypesAgain(queryClient);
    }
  };
}
