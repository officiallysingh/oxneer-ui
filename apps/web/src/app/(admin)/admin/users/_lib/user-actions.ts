/** What the screen offers to do to a user, by who is looking: the feature's table of actions. */
import type { User } from '@oxneer/api';

import { P, type ActionState, type Permission, type Viewer } from '@/lib/permissions';

export type UserAction =
  'view' | 'edit' | 'manageAccess' | 'resetPassword' | 'unlock' | 'enable' | 'disable' | 'delete';

/** What is done to several users at once. */
export type UserBulkAction = 'enable' | 'disable' | 'assignRole';

type UserToActOn = Pick<User, 'username' | 'enabled' | 'accountNonLocked'>;

/** The edit form holds something to change for whoever holds one of these. */
const CHANGES_OF_THE_FORM: readonly Permission[] = [
  P.users.updateBasic,
  P.users.enableDisable,
  P.users.unlock,
  P.users.promptPasswordChange,
];

// The backend refuses both to everyone, whatever they hold
// (`user-self-access-update-not-allowed`, `user-self-delete-not-allowed`).
const OWN_ACCESS = 'You can’t change your own roles and permissions';
const OWN_ACCOUNT = 'You can’t delete your own account';

/**
 * The actions to show for a user, in the order of the menu. An action the viewer lacks the
 * permission for, or that does not apply to this user, is not in the list; one the viewer may
 * do, but not to this user, is there disabled with the reason.
 */
export function userActions(user: UserToActOn, viewer: Viewer): ActionState<UserAction>[] {
  const isOwnAccount = viewer.username !== null && user.username === viewer.username;
  const actions: ActionState<UserAction>[] = [{ action: 'view', enabled: true }];

  if (viewer.canGiveAccess || viewer.canAny(CHANGES_OF_THE_FORM)) {
    actions.push({ action: 'edit', enabled: true });
  }
  if (viewer.canGiveAccess) {
    actions.push(
      isOwnAccount
        ? { action: 'manageAccess', enabled: false, reason: OWN_ACCESS }
        : { action: 'manageAccess', enabled: true },
    );
  }
  if (viewer.can(P.users.resetPassword)) actions.push({ action: 'resetPassword', enabled: true });
  if (viewer.can(P.users.unlock) && !user.accountNonLocked) {
    actions.push({ action: 'unlock', enabled: true });
  }
  if (viewer.can(P.users.enableDisable)) {
    actions.push({ action: user.enabled ? 'disable' : 'enable', enabled: true });
  }
  if (viewer.can(P.users.delete)) {
    actions.push(
      isOwnAccount
        ? { action: 'delete', enabled: false, reason: OWN_ACCOUNT }
        : { action: 'delete', enabled: true },
    );
  }
  return actions;
}

/** The action as the list has it, or undefined when it is not offered. */
export function stateOf(
  actions: readonly ActionState<UserAction>[],
  action: UserAction,
): ActionState<UserAction> | undefined {
  return actions.find((candidate) => candidate.action === action);
}

/** Whether a button outside the menu shows for the action: it is offered, and not disabled. */
export function isOffered(
  actions: readonly ActionState<UserAction>[],
  action: UserAction,
): boolean {
  return stateOf(actions, action)?.enabled === true;
}

/** What the viewer may do to the users picked in the list. */
export function bulkUserActions(viewer: Viewer): UserBulkAction[] {
  const actions: UserBulkAction[] = [];
  if (viewer.can(P.users.enableDisable)) actions.push('enable', 'disable');
  if (viewer.canGiveAccess) actions.push('assignRole');
  return actions;
}

/**
 * The confirmation of a delete, as the backend's change note of 2026-12-24 words it: a delete
 * keeps the record, marked, and nothing checks what the user is part of.
 */
export function deleteWarning(user: Pick<User, 'firstName' | 'lastName' | 'username'>): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username;
  return (
    `Delete ${name} (${user.username})? They can no longer sign in. This can’t be undone, and ` +
    `the username ${user.username} can never be used again. Their email and mobile number ` +
    'become free for a new account. If they take part in an auction that has not finished, are ' +
    'owed a refund or are named as an auctioneer, those records stay, but they can no longer ' +
    'act on them or get emails about them.'
  );
}
