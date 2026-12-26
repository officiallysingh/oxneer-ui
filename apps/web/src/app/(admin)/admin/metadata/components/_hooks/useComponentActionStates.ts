'use client';

import { useSession } from '@/hooks/useSession';

import { componentActions, mayAddComponent } from '../_lib/component-actions';

/** What the signed-in user may do to components: the feature's table, asked for the viewer. */
export function useComponentActionStates() {
  const { viewer } = useSession();
  return { mayAdd: mayAddComponent(viewer), ofComponent: componentActions(viewer) };
}

export type ComponentActionStates = ReturnType<typeof useComponentActionStates>;
