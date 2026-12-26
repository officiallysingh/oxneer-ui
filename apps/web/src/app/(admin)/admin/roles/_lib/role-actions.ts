/** What the screen offers to do to a role, by who is looking: the feature's table of actions. */
import type { Role } from '@oxneer/api';

import type { ActionState, Viewer } from '@/lib/permissions';

export type RoleAction = 'view' | 'edit' | 'duplicate' | 'copyName' | 'delete';

/**
 * The backend lets only the superadmin and system-level users create, change and delete a role
 * (403 for everyone else, whatever they hold). Everybody else sees the roles read-only.
 */
export function mayManageRoles(viewer: Viewer): boolean {
  return viewer.canGiveAccess;
}

/** The actions to show for a role, in the order of the menu. */
export function roleActions(viewer: Viewer): ActionState<RoleAction>[] {
  if (!mayManageRoles(viewer)) {
    return [
      { action: 'view', enabled: true },
      { action: 'copyName', enabled: true },
    ];
  }
  return [
    { action: 'edit', enabled: true },
    { action: 'duplicate', enabled: true },
    { action: 'copyName', enabled: true },
    { action: 'delete', enabled: true },
  ];
}

/** Whether a button outside the menu shows for the action. */
export function isOffered(
  actions: readonly ActionState<RoleAction>[],
  action: RoleAction,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}

/** What a change of a role's permissions, and its deletion, do to the people who hold it. */
export const SIGNS_OUT_HOLDERS =
  'Everyone who holds this role is signed out and has to sign in again.';

/** The confirmation of a delete. */
export function deleteWarning(role: Pick<Role, 'label'>): string {
  return (
    `Delete ${role.label}? It is taken from every user who holds it, and they keep only the ` +
    `permissions they have from other roles or directly. ${SIGNS_OUT_HOLDERS} This can’t be undone.`
  );
}
