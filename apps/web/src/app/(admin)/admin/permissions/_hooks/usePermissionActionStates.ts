'use client';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import { permissionActions, type PermissionAction } from '../_lib/permission-actions';

/** What the signed-in user may do to a permission: the feature's table, asked for the viewer. */
export function usePermissionActionStates(): ActionState<PermissionAction>[] {
  const { viewer } = useSession();
  return permissionActions(viewer);
}
