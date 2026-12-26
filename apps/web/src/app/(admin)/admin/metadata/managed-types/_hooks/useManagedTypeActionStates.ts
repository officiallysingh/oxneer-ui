'use client';

import { useSession } from '@/hooks/useSession';

import { managedTypeActions, mayAddManagedType } from '../_lib/managed-type-actions';

/** What the signed-in user may do to managed types: the feature's table, asked for the viewer. */
export function useManagedTypeActionStates() {
  const { viewer } = useSession();
  return { mayAdd: mayAddManagedType(viewer), ofType: managedTypeActions(viewer) };
}
