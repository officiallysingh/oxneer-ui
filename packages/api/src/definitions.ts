/**
 * Definitions: the properties of a form a participant fills, or of what a listing says about
 * itself. The backend calls the two a managed type of kind FORM and CATALOGUE.
 */
import type { Api } from './client';
import type { Schemas } from './types';
import { dataOf } from './versioned';
import type { NameOf } from './wire';

/**
 * One property: `name` is the key of its value, `dataType` says what the value is. A `GROUP` has
 * `properties`, a `LIST` has `items`, and no other data type has either.
 */
export type PropertyDefinition = Schemas['PropertyDefinition'];
/** What each item of a `LIST` is: a data type with its rules, or a `GROUP` with its properties. */
export type ItemDefinition = Schemas['ItemDefinition'];
/** `'STRING' | 'INTEGER' | … | 'FILE' | 'ADDRESS' | 'GROUP' | 'LIST'`. */
export type DataTypeName = NameOf<PropertyDefinition['dataType']>;
/** A rule a value must meet, with the sentence a violation reads. Narrow it with `isKind`. */
export type PropertyRule = NonNullable<PropertyDefinition['validators']>[number];
/** `'NOT_NULL' | 'SIZE' | 'ONE_OF' | …`. */
export type PropertyRuleName = NameOf<PropertyRule['type']>;
/** A value a `ONE_OF` rule allows, with the label to show for it. */
export type PropertyOption = Schemas['Option'];
/** The properties as they were at one revision: a record names the revision it was written with. */
export type DefinitionRevision = Schemas['ManagedTypeRevisionVM'];

/**
 * The properties a record's values are read with. Needs no sign-in: a participant renders a form
 * with it and a visitor a listing. An unknown revision is a 404 `managed-type-revision-not-found`.
 */
export async function getDefinitionRevision(
  api: Api,
  typeId: string,
  revision: number,
): Promise<DefinitionRevision> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}/revisions/{revision}', {
    params: { path: { id: typeId, revision } },
  });
  return dataOf(answer);
}
