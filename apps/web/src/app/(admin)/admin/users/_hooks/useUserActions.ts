'use client';

import { useState } from 'react';
import {
  deleteUser as deleteUserCall,
  getUser,
  resetUserPassword,
  updateUser,
  type User,
  type UserChange,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';
import { isRoutedProblem } from '@/lib/problem-routing';

import { plural } from '../_lib/user-display';
import { userQueries } from './userQueries';

/** A role to give, as the bulk bar offers it. */
interface RoleToGive {
  id: string;
  label: string;
}

interface ChangeOfAUser {
  id: string;
  /** The change, from the user as they are now. */
  changeOf: (current: User) => UserChange;
}

function who(users: Pick<User, 'username'>[]) {
  const only = users.length === 1 ? users[0]?.username : undefined;
  return only ? `@${only}` : plural(users.length, 'user');
}

/**
 * A change needs the version it replaces, and a row of the list carries none (BF-00-42). So the
 * user is read first and changed with the version of that read: the action applies to the user
 * as they are now, not as the row showed them.
 */
async function changeUser({ id, changeOf }: ChangeOfAUser) {
  const current = await getUser(api, id);
  return updateUser(api, id, changeOf(current.data), current.etag);
}

/**
 * What can be done to a user from the list, the drawer, the view and the edit page, each with
 * its message. Whatever shows users is read again afterwards.
 */
export function useUserActions() {
  const queryClient = useQueryClient();
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  // As mutations, so that the app handles what no screen does: an ended session, a lost permission.
  const change = useMutation({ mutationFn: changeUser });
  const passwordReset = useMutation({ mutationFn: (id: string) => resetUserPassword(api, id) });
  const deletion = useMutation({ mutationFn: (id: string) => deleteUserCall(api, id) });

  const track = (ids: string[], busy: boolean) =>
    setBusyIds((before) => {
      const next = new Set(before);
      ids.forEach((id) => (busy ? next.add(id) : next.delete(id)));
      return next;
    });

  /** Does `act` to each user, says what did not work, and answers the users it worked for. */
  const actOn = async (users: User[], act: (user: User) => Promise<unknown>): Promise<User[]> => {
    const ids = users.map((user) => user.id);
    track(ids, true);
    const results = await Promise.allSettled(users.map(act));
    track(ids, false);
    void queryClient.invalidateQueries({ queryKey: userQueries.all });

    const refusals = results.flatMap((result) =>
      result.status === 'rejected' ? [result.reason as unknown] : [],
    );
    tellRefusals(refusals, users.length);
    return users.filter((_, index) => results[index]?.status === 'fulfilled');
  };

  const setEnabled = async (users: User[], enabled: boolean, undoable = true) => {
    const done = await actOn(users, (user) =>
      change.mutateAsync({ id: user.id, changeOf: () => ({ enabled }) }),
    );
    if (done.length === 0) return;
    toast.success(
      `${who(done)} ${enabled ? 'enabled' : 'disabled'}`,
      undoable
        ? { action: { label: 'Undo', onClick: () => void setEnabled(done, !enabled, false) } }
        : undefined,
    );
  };

  const unlock = async (user: User) => {
    const done = await actOn([user], () =>
      change.mutateAsync({ id: user.id, changeOf: () => ({ unlock: true }) }),
    );
    if (done.length > 0) toast.success(`${who(done)} unlocked`);
  };

  const assignRole = async (users: User[], role: RoleToGive) => {
    const targets = users.filter((user) => !(user.roles ?? []).some((held) => held.id === role.id));
    if (targets.length === 0) {
      toast.info(`Everyone selected already has ${role.label}`);
      return;
    }
    // The roles are replaced as a whole, so the new one is added to those the user has now.
    const withTheRole = (current: User): UserChange => ({
      roles: [...new Set([...(current.roles ?? []).map((held) => held.id), role.id])],
    });
    const done = await actOn(targets, (user) =>
      change.mutateAsync({ id: user.id, changeOf: withTheRole }),
    );
    if (done.length > 0) toast.success(`${role.label} assigned to ${who(done)}`);
  };

  /** Resolves true when the new password was mailed. */
  const resetPassword = async (user: User): Promise<boolean> => {
    const done = await actOn([user], () => passwordReset.mutateAsync(user.id));
    if (done.length > 0) toast.success(`A new password was emailed to ${who(done)}`);
    return done.length > 0;
  };

  /** Resolves true when the user was deleted. */
  const deleteUser = async (user: User): Promise<boolean> => {
    const done = await actOn([user], () => deletion.mutateAsync(user.id));
    if (done.length > 0) toast.success(`${who(done)} deleted`);
    return done.length > 0;
  };

  return { busyIds, setEnabled, unlock, assignRole, resetPassword, deleteUser };
}

/**
 * One refusal is said in the backend's sentence. Of several only the number is said: the
 * sentences would hide each other. What the app routes itself is not said again.
 */
function tellRefusals(refusals: unknown[], attempted: number): void {
  const toTell = refusals.filter((refusal) => !isRoutedProblem(refusal));
  if (toTell.length === 0) return;
  if (attempted === 1) return tellProblem(toTell[0]);
  toast.error(`${plural(toTell.length, 'user')} could not be changed. Try again.`);
}

export type UserActions = ReturnType<typeof useUserActions>;
