/**
 * The forms a step can ask a participant to fill (setup.md, "Metadata: form types"): the managed
 * types of the kind `FORM`. A participation form or custom form step names one of them and one
 * of its revisions, and keeps that revision when the form is changed later. A revision's fields
 * are read with `getDefinitionRevision` (`definitions.ts`).
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

/** A form to choose, with the number of its latest revision: the one a new step takes. */
export type FormType = Schemas['ManagedTypeSummary'];

/** One revision of a form: its number, the note written for it and what it changed. */
export type FormTypeRevision = Schemas['ManagedTypeRevisionSummary'];
export type FormTypeChange = Schemas['DefinitionChange'];
export type FormTypeChangeKind = NonNullable<FormTypeChange['type']>;

/** A form by its id: also one that was deleted since a step took it (`deleted`). */
export type FormTypeDetails = Schemas['ManagedTypeVM'];

export type ParticipationFormStepInput = Schemas['ParticipationFormStepInput'];
export type FormStepInput = Schemas['FormStepInput'];

/** The forms that can be chosen; deleted ones are not listed. `phrase` searches their names. */
export async function listFormTypes(api: Api, phrase?: string): Promise<FormType[]> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/summaries', {
    params: { query: { type: 'FORM', ...(phrase ? { phrases: [phrase] } : {}) } },
  });
  return dataOf(answer);
}

/** The revisions of a form, oldest first. Also answered for a deleted form. */
export async function listFormTypeRevisions(api: Api, typeId: string): Promise<FormTypeRevision[]> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}/revisions', {
    params: { path: { id: typeId } },
  });
  return dataOf(answer);
}

/** One form by its id, for the form a saved step holds: its name, and whether it was deleted. */
export async function getFormType(api: Api, typeId: string): Promise<FormTypeDetails> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}', {
    params: { path: { id: typeId } },
  });
  return dataOf(answer);
}
