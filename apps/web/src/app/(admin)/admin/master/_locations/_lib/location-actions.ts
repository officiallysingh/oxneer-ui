/** What the screens offer to do to a state, a city and an area, by who is looking: the feature's table of actions. */
import { P, type ActionState, type Viewer } from '@/lib/permissions';

import type { AreaRow, CityRow, StateRow } from './location-rows';

export type StateAction = 'addCity' | 'edit' | 'delete';
export type CityAction = 'addArea' | 'edit' | 'delete';
export type AreaAction = 'edit' | 'delete';

/** Whether the viewer may add a state, a city or an area: one permission creates on every level. */
export function mayAdd(viewer: Viewer): boolean {
  return viewer.can(P.locations.create);
}

/** The actions on a state's row. A reader gets none. */
export function stateActions(viewer: Viewer): ActionState<StateAction>[] {
  const actions: ActionState<StateAction>[] = [];
  if (viewer.can(P.locations.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.locations.create)) actions.push({ action: 'addCity', enabled: true });
  if (viewer.can(P.locations.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

export function cityActions(viewer: Viewer): ActionState<CityAction>[] {
  const actions: ActionState<CityAction>[] = [];
  if (viewer.can(P.locations.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.locations.create)) actions.push({ action: 'addArea', enabled: true });
  if (viewer.can(P.locations.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

export function areaActions(viewer: Viewer): ActionState<AreaAction>[] {
  const actions: ActionState<AreaAction>[] = [];
  if (viewer.can(P.locations.update)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.locations.delete)) actions.push({ action: 'delete', enabled: true });
  return actions;
}

/** Whether a button shows for the action. */
export function isOffered<Action extends string>(
  actions: readonly ActionState<Action>[],
  action: Action,
): boolean {
  return actions.some((candidate) => candidate.action === action && candidate.enabled);
}

/** What a delete confirmation is open for. */
export type Deleting =
  | { kind: 'state'; row: StateRow }
  | { kind: 'city'; row: CityRow }
  | { kind: 'area'; row: AreaRow };

/** What the confirmation says: the backend deletes a state with its cities, and a city with its areas. */
export function deleteWarning(deleting: Deleting): string {
  const gone = `${deleting.row.name} is deleted for good`;
  switch (deleting.kind) {
    case 'state':
      return `${gone}, with all its cities and their areas.`;
    case 'city':
      return `${gone}, with all its areas.`;
    case 'area':
      return `${gone}.`;
  }
}
