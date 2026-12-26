'use client';

import type { Permission } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import { permissionActions, type PermissionAction } from '../_lib/permission-actions';

/**
 * What the signed-in user may do to a permission: the feature's table, asked for the viewer.
 * Nothing while no permission is open.
 */
export function usePermissionActionStates(
  permission: Pick<Permission, 'name'> | null,
): ActionState<PermissionAction>[] {
  const { viewer } = useSession();
  return permission ? permissionActions(permission, viewer) : [];
}
