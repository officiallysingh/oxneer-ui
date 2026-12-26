/** What the screen offers to do to a permission, by who is looking: the feature's table of actions. */
import { P, type ActionState, type Viewer } from '@/lib/permissions';

/**
 * There is no create and no delete: permissions are part of the platform. What can be changed
 * is how one is called and described.
 */
export type PermissionAction = 'edit' | 'view' | 'copyName';

/** The actions to show for a permission, in the order of the menu. */
export function permissionActions(viewer: Viewer): ActionState<PermissionAction>[] {
  const open: PermissionAction = viewer.can(P.permissions.update) ? 'edit' : 'view';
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
