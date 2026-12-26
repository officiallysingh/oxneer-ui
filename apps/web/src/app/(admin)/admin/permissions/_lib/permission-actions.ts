/** What the screen offers to do to a permission, by who is looking: the feature's table of actions. */
import type { Permission } from '@oxneer/api';

import { P, type ActionState, type Viewer } from '@/lib/permissions';

/**
 * There is no create and no delete: permissions are part of the platform. What can be changed
 * is how one is called and described.
 */
export type PermissionAction = 'edit' | 'view' | 'copyName';

/** The two permissions the backend lets nobody change: 409 `platform-permission-update-not-allowed`. */
const NEVER_CHANGED: readonly string[] = ['platform.superadmin', 'platform.system'];

/** Whether the permission is one of the platform's own two, which nobody changes. */
export function isNeverChanged(permission: Pick<Permission, 'name'>): boolean {
  return NEVER_CHANGED.includes(permission.name);
}

/** The actions to show for a permission, in the order of the menu. */
export function permissionActions(
  permission: Pick<Permission, 'name'>,
  viewer: Viewer,
): ActionState<PermissionAction>[] {
  const mayChange = viewer.can(P.permissions.update) && !isNeverChanged(permission);
  const open: PermissionAction = mayChange ? 'edit' : 'view';
  return [
    { action: open, enabled: true },
    { action: 'copyName', enabled: true },
  ];
}

/** Whether a button outside the menu shows for the action. */
export function isOffered(
  actions: readonly ActionState<PermissionAction>[],
  action: PermissionAction,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}
