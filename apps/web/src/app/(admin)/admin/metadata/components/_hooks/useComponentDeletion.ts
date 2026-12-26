'use client';

import { deleteComponent, type Component } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { readComponentsAgain } from './componentQueries';

/** Deletes a component. Answers whether it is gone; whatever comes of it, the list is read again. */
export function useComponentDeletion() {
  const queryClient = useQueryClient();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: (id: string) => deleteComponent(api, id) });

  return async (component: Pick<Component, 'id' | 'name'>): Promise<boolean> => {
    try {
      await deletion.mutateAsync(component.id);
      toast.success(`${component.name} deleted`);
      return true;
    } catch (refusal) {
      tellProblem(refusal);
      return false;
    } finally {
      void readComponentsAgain(queryClient);
    }
  };
}
