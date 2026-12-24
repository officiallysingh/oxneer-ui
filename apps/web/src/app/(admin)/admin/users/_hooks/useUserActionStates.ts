'use client';

import type { User } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import { userActions, type UserAction } from '../_lib/user-actions';

/** What the signed-in user may do to this user: the feature's table, asked for the viewer. */
export function useUserActionStates(user: User): ActionState<UserAction>[] {
  const { viewer } = useSession();
  return userActions(user, viewer);
}
