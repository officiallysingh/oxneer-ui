/** What the screen offers to do to a managed type, by who is looking: the feature's table of actions. */
import { P, type ActionState, type Viewer } from '@/lib/permissions';

export type ManagedTypeAction = 'edit' | 'duplicate' | 'delete';

export function mayAddManagedType(viewer: Viewer): boolean {
  return viewer.can(P.managedTypes.create);
}

/** The actions on a type's row. A reader gets none: the row opens the view. */
export function managedTypeActions(viewer: Viewer): ActionState<ManagedTypeAction>[] {
  const actions: ActionState<ManagedTypeAction>[] = [];
  if (viewer.can(P.managedTypes.update)) actions.push({ action: 'edit', enabled: true });
  // A duplicate is a new type begun from this one's fields.
  if (viewer.can(P.managedTypes.create)) actions.push({ action: 'duplicate', enabled: true });
  if (viewer.can(P.managedTypes.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}
