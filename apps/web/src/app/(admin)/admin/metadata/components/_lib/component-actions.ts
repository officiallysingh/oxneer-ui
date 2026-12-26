/** What the screen offers to do to a component, by who is looking: the feature's table of actions. */
import { P, type ActionState, type Viewer } from '@/lib/permissions';

export type ComponentAction = 'edit' | 'delete';

export const COMPONENTS = '/admin/metadata/components';

/** The pages of the forms. Each shows "no access" to who lacks the permission of its action. */
export const componentHref = {
  new: `${COMPONENTS}/new`,
  edit: (id: string) => `${COMPONENTS}/${id}/edit`,
};

export function mayAddComponent(viewer: Viewer): boolean {
  return viewer.can(P.components.create);
}

/** The actions on a component's row. A reader gets none: the row opens the view. */
export function componentActions(viewer: Viewer): ActionState<ComponentAction>[] {
  const actions: ActionState<ComponentAction>[] = [];
  if (viewer.can(P.components.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.components.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

/** Whether a button shows for the action. */
export function isOffered(
  actions: readonly ActionState<ComponentAction>[],
  action: ComponentAction,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}

/** A catalogue or a form holds a copy of a component's fields, so a delete takes nothing from them. */
export const DELETE_KEEPS_COPIES =
  'Catalogues and forms that were built with it keep their copy of its fields.';
