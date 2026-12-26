/** What the action tables of the template screens share. */
import type { ActionState } from '@/lib/permissions';

/** Whether a button shows for the action. */
export function isOffered<Action extends string>(
  actions: readonly ActionState<Action>[],
  action: Action,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}
