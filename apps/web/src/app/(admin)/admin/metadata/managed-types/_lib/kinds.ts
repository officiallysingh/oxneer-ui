/**
 * The two kinds of managed type, as the screens speak of them. The backend calls them
 * `CATALOGUE` and `FORM`; each has a menu entry and routes of its own, and one set of screens.
 */
import type { ManagedTypeKind } from '@oxneer/api';

export interface KindWords {
  kind: ManagedTypeKind;
  /** Where the list and the forms of the kind are. */
  path: string;
  /** The list's title. */
  title: string;
  /** What one is called, and several: "catalogue", "catalogues". */
  one: string;
  many: string;
  /** What the kind is for, under the list's title. */
  about: string;
  /** Said when there is none yet. */
  emptyHint: string;
  /** What takes one, and keeps the revision it took: "a listing", "an auction step". */
  takenBy: string;
  /** Those that take it, in a sentence about several. */
  takers: string;
}

export const KINDS: Record<ManagedTypeKind, KindWords> = {
  CATALOGUE: {
    kind: 'CATALOGUE',
    path: '/admin/metadata/listing-catalogs',
    title: 'Listing catalogues',
    one: 'catalogue',
    many: 'catalogues',
    about: 'The fields a listing fills in about what is sold',
    emptyHint: 'A catalogue holds the fields a listing fills in about what is sold.',
    takenBy: 'a listing',
    takers: 'listings',
  },
  FORM: {
    kind: 'FORM',
    path: '/admin/metadata/custom-forms',
    title: 'Custom forms',
    one: 'form',
    many: 'forms',
    about: 'The fields an auction step asks a participant to fill in',
    emptyHint: 'A form holds the fields an auction step asks a participant to fill in.',
    takenBy: 'an auction step',
    takers: 'auction steps',
  },
};

/** Names the type a new one is begun from, in the address of the form that creates. */
export const COPY_PARAM = 'from';

/** The pages of a kind. The form pages show "no access" to who lacks the permission of their action. */
export function managedTypeHref(kind: ManagedTypeKind) {
  const { path } = KINDS[kind];
  return {
    list: path,
    new: `${path}/new`,
    edit: (id: string) => `${path}/${id}/edit`,
    /** The form that creates, begun from another type's fields. */
    duplicate: (id: string) => `${path}/new?${COPY_PARAM}=${id}`,
  };
}

/** "Revision 3". */
export function revisionLabel(revision: number): string {
  return `Revision ${revision}`;
}

/**
 * What a delete does, for the dialog that asks: the backend removes a type nothing was ever
 * saved with, and only marks any other (BF-50-10: its name and description then stay taken).
 */
export function deleteConsequence(kind: ManagedTypeKind): string {
  const { one, takenBy, takers } = KINDS[kind];
  return (
    `A ${one} that ${takenBy} was saved with is not removed: it is marked deleted, the ${takers} ` +
    `that use it keep working, nothing new can choose it, and its name stays taken. ` +
    `One that was never used is deleted for good.`
  );
}
