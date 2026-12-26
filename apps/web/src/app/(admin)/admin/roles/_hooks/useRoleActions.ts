'use client';

import { deleteRole as deleteRoleCall, type Role } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { roleQueries } from './roleQueries';

/** What is done to a role from its row: deleting it. The list is read again afterwards. */
export function useRoleActions() {
  const queryClient = useQueryClient();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: (id: string) => deleteRoleCall(api, id) });

  /** Resolves true when the role was deleted. */
  const deleteRole = async (role: Role): Promise<boolean> => {
    try {
      await deletion.mutateAsync(role.id);
    } catch (refusal) {
      tellProblem(refusal);
      return false;
    } finally {
      void queryClient.invalidateQueries({ queryKey: roleQueries.all });
    }
    toast.success(`${role.label} deleted`);
    return true;
  };

  return { deleteRole };
}
