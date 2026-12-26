/** What the screen offers to do to a bank, by who is looking: the feature's table of actions. */
import type { Bank } from '@oxneer/api';

import { P, type ActionState, type Viewer } from '@/lib/permissions';

export type BankAction = 'edit' | 'delete';

export function mayAddBank(viewer: Viewer): boolean {
  return viewer.can(P.banks.create);
}

/** The actions on a bank's row. A reader gets none. */
export function bankActions(viewer: Viewer): ActionState<BankAction>[] {
  const actions: ActionState<BankAction>[] = [];
  if (viewer.can(P.banks.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.banks.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

/** Whether a button shows for the action. */
export function isOffered(
  actions: readonly ActionState<BankAction>[],
  action: BankAction,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}

/**
 * What the confirmation of a delete says. The backend deletes a bank that saved accounts are at
 * and then answers those accounts without a bank (BF-50-08); no call says whether a bank is used.
 */
export function deleteWarning(bank: Bank): string {
  return `${bank.name} is deleted for good. Delete only a bank that no saved account is at: nothing checks it, and a person with an account at a deleted bank can no longer open their bank accounts.`;
}
