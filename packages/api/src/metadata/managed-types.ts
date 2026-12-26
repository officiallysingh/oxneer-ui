/**
 * Managed types: the definitions an administrator writes. A `CATALOGUE` says what a listing
 * tells about itself, a `FORM` what a step asks a participant. The properties of a type are
 * kept as revisions: a record names the revision it was written with and keeps it when the type
 * is changed later (`getDefinitionRevision` in `definitions.ts` reads one).
 *
 * Reading needs `templates.managed-types.read`; creating, changing and deleting each their own
 * permission.
 */
import type { Api } from '../client';
import type { PropertyDefinition } from '../definitions';
import type { operations } from '../generated/schema';
import type { Schemas } from '../types';
import { dataOf, versioned, written, type Versioned, type Written } from '../versioned';
import type { Page } from '../wire';
import type { PropertyDefinitionToSend } from './definition-requests';

/** What a managed type defines. Fixed when the type is created. */
export type ManagedTypeKind = NonNullable<Schemas['ManagedTypeVM']['type']>;

/** A managed type as a list answers it: without its properties. */
export interface ManagedType {
  id: string;
  name: string;
  description: string;
  type: ManagedTypeKind;
  /** A set: the backend promises no order. */
  tags: string[];
  /** Deleted while records use it: they still read it, nothing new may choose it. */
  deleted: boolean;
  /** The number of its latest revision, the one a new record takes. */
  latestRevision: number;
}

/** A managed type read by its id: with the properties of its latest revision. */
export interface ManagedTypeDetails extends ManagedType {
  properties: PropertyDefinition[];
}

/** A type to choose, with the number of its latest revision. */
export type ManagedTypeSummary = Schemas['ManagedTypeSummary'];

/** One revision of a type: its number, the note written for it and what it changed. */
export type ManagedTypeRevision = Schemas['ManagedTypeRevisionSummary'];
/** One thing a revision changed from the one before: the property's path and what happened to it. */
export type DefinitionChange = Schemas['DefinitionChange'];
export type DefinitionChangeKind = NonNullable<DefinitionChange['type']>;

/**
 * `phrases` are looked for in the name, the description and the tags, each as it is typed.
 * `sort` takes `name` only. Deleted types are left out.
 */
export type ManagedTypeQuery = NonNullable<
  operations['get-managed-types-page']['parameters']['query']
>;

/** Which types to choose from. */
export interface ManagedTypeSummaryQuery {
  type?: ManagedTypeKind;
  phrases?: string[];
}

/**
 * `name` takes 3 to 50 characters and `description` 5 to 255, and no other type of either kind
 * has the same name or the same description; at most 5 `tags`, each 2 to 10 letters or digits in
 * words; at least one property. The kind is fixed from here on.
 */
export interface ManagedTypeCreation {
  name: string;
  description: string;
  type: ManagedTypeKind;
  tags?: string[];
  properties: PropertyDefinitionToSend[];
}

function managedTypeOf(answered: Schemas['ManagedTypeVM']): ManagedType {
  return {
    id: answered.id ?? '',
    name: answered.name ?? '',
    description: answered.description ?? '',
    // Every type has a kind: the backend refuses a creation without one.
    type: answered.type ?? 'CATALOGUE',
    tags: answered.tags ?? [],
    deleted: answered.deleted ?? false,
    latestRevision: answered.latestRevision ?? 1,
  };
}

/** A page of the types, of one kind or of both. An unknown kind is a 400 `bad-request`. */
export async function listManagedTypes(
  api: Api,
  query: ManagedTypeQuery = {},
): Promise<Page<ManagedType>> {
  const answer = await api.GET('/api/v1/meta-data/managed-types', { params: { query } });
  const page = dataOf(answer);
  return { content: (page.content ?? []).map(managedTypeOf), page: page.page };
}

/** The types that can be chosen, whole and unpaged; deleted ones are not listed. */
export async function listManagedTypeSummaries(
  api: Api,
  query: ManagedTypeSummaryQuery = {},
): Promise<ManagedTypeSummary[]> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/summaries', {
    params: { query },
  });
  return dataOf(answer);
}

/**
 * One type with the properties of its latest revision, and the `ETag` a change of its name,
 * description or tags sends back. Also answered for a type that was deleted while records use it
 * (`deleted`). 404 `managed-type-not-found`.
 */
export async function getManagedType(api: Api, id: string): Promise<Versioned<ManagedTypeDetails>> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}', {
    params: { path: { id } },
  });
  const read = versioned(answer);
  return {
    ...read,
    data: { ...managedTypeOf(read.data), properties: read.data.properties ?? [] },
  };
}

/** The revisions of a type, oldest first. Also answered for a deleted type. */
export async function listManagedTypeRevisions(
  api: Api,
  id: string,
): Promise<ManagedTypeRevision[]> {
  const answer = await api.GET('/api/v1/meta-data/managed-types/{id}/revisions', {
    params: { path: { id } },
  });
  return dataOf(answer);
}

/**
 * Creates a type with its first revision. A name another type has is a 409 `conflict` "A managed
 * type with this name already exists", a description another type has a 409 `conflict` that
 * names nothing; neither names its field (BF-50-09).
 */
export async function createManagedType(api: Api, type: ManagedTypeCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/meta-data/managed-types', {
    // The generated type asks for more than the backend does (see `definition-requests.ts`).
    body: type as unknown as Schemas['ManagedTypeCreationRQ'],
  });
  return written(answer);
}

/**
 * Deletes a type no record uses. One a record uses is only marked deleted: its records keep
 * reading it and nothing new may choose it. 404 `managed-type-not-found` for an unknown one.
 */
export async function deleteManagedType(api: Api, id: string): Promise<Written> {
  const answer = await api.DELETE('/api/v1/meta-data/managed-types/{id}', {
    params: { path: { id } },
  });
  return written(answer);
}
