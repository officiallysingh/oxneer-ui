/**
 * The forms a step can ask a participant to fill (setup.md, "Metadata: form types"): the managed
 * types of the kind `FORM`, under the names the auction wizard knows them by. A participation
 * form or custom form step names one of them and one of its revisions, and keeps that revision
 * when the form is changed later. A revision's fields are read with `getDefinitionRevision`
 * (`definitions.ts`).
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';
import {
  listManagedTypeRevisions,
  listManagedTypeSummaries,
  type DefinitionChange,
  type DefinitionChangeKind,
  type ManagedTypeRevision,
  type ManagedTypeSummary,
} from './managed-types';

/** A form to choose, with the number of its latest revision: the one a new step takes. */
export type FormType = ManagedTypeSummary;

/** One revision of a form: its number, the note written for it and what it changed. */
export type FormTypeRevision = ManagedTypeRevision;
export type FormTypeChange = DefinitionChange;
export type FormTypeChangeKind = DefinitionChangeKind;

/** A form by its id: also one that was deleted since a step took it (`deleted`). */
export type FormTypeDetails = Schemas['ManagedTypeVM'];

/** The forms that can be chosen; deleted ones are not listed. `phrase` searches their names. */
export function listFormTypes(api: Api, phrase?: string): Promise<FormType[]> {
  return listManagedTypeSummaries(api, { type: 'FORM', ...(phrase ? { phrases: [phrase] } : {}) });
}

/** The revisions of a form, oldest first. Also answered for a deleted form. */
export function listFormTypeRevisions(api: Api, typeId: string): Promise<FormTypeRevision[]> {
  return listManagedTypeRevisions(api, typeId);
}

/** One form by its id, for the form a saved step holds: its name, and whether it was deleted. */
export async function getFormType(api: Api, typeId: string): Promise<FormTypeDetails> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}', {
    params: { path: { id: typeId } },
  });
  return dataOf(answer);
}
