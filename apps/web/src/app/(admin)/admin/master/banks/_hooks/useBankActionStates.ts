'use client';

import { useSession } from '@/hooks/useSession';

import { bankActions, mayAddBank } from '../_lib/bank-actions';

/** What the signed-in user may do to banks: the feature's table, asked for the viewer. */
export function useBankActionStates() {
  const { viewer } = useSession();
  return { mayAdd: mayAddBank(viewer), ofBank: bankActions(viewer) };
}

export type BankActionStates = ReturnType<typeof useBankActionStates>;
