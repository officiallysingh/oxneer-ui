/** A component's fields put into the fields of a catalogue, a form or another component. */
import type { PropertyDefinition } from '@oxneer/api';

import { draftsOf, type PropertyDraft } from './property-draft';

/**
 * The fields with those of a component after them. They are a copy: the backend keeps no tie
 * between a component and what was built with it, so a later change of the component changes
 * nothing here. No two fields beside each other share a name, so a name that is taken gets the
 * next free number (`length`, `length_2`).
 */
export function withFieldsOf(
  drafts: readonly PropertyDraft[],
  definitions: readonly PropertyDefinition[],
): PropertyDraft[] {
  const taken = new Set(drafts.map((draft) => draft.name));
  const inserted = draftsOf(definitions).map((draft) => {
    const name = freeNameFor(draft.name, taken);
    taken.add(name);
    return { ...draft, name };
  });
  return [...drafts, ...inserted];
}

function freeNameFor(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  let number = 2;
  while (taken.has(`${name}_${number}`)) number += 1;
  return `${name}_${number}`;
}

/**
 * The component the dialog inserts: the chosen one while the list shows it. A search for other
 * words takes it off the screen, and what is not on the screen is not inserted.
 */
export function chosenAmong<Found extends { id: string }>(
  chosen: Found | null,
  shown: readonly Found[] | undefined,
): Found | null {
  if (!chosen) return null;
  return shown?.find((candidate) => candidate.id === chosen.id) ?? null;
}
