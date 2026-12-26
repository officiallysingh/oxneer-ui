'use client';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import { roleActions, type RoleAction } from '../_lib/role-actions';

/** What the signed-in user may do to a role: the feature's table, asked for the viewer. */
export function useRoleActionStates(): ActionState<RoleAction>[] {
  const { viewer } = useSession();
  return roleActions(viewer);
}
