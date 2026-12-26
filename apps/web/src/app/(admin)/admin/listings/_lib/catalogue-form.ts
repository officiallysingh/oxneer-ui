/**
 * The form of a listing's catalogue values: which catalogue, which of its revisions, and the
 * values by property name. The values are the backend's to judge: it knows the rules of every
 * field of the revision, and names what it refuses by the property's path.
 */
import {
  ApiProblem,
  type CatalogueValues,
  type Listing,
  type ManagedTypeSummary,
  type PropertyDefinition,
} from '@oxneer/api';
import { z } from 'zod';

import {
  initialValuesOf,
  valuesToSend,
  type PropertyErrors,
  type PropertyValues,
} from '@/lib/attributes/form-values';

export interface CatalogueFormValues {
  /** The id of the catalogue. Empty: none is chosen. */
  typeId: string;
  /** The revision of the catalogue the values are for. 0 while no catalogue is chosen. */
  revision: number;
  values: PropertyValues;
}

export const NO_CATALOGUE: CatalogueFormValues = { typeId: '', revision: 0, values: {} };

/** The ids of the form's fields, for the labels and the error summary. */
export const CATALOGUE_FIELD_ID = 'listing-catalogue-type';

export function catalogueValuesOf(listing: Listing): CatalogueFormValues {
  const saved = listing.catalogueValues;
  if (!saved) return NO_CATALOGUE;
  return { typeId: saved.typeId, revision: saved.revision, values: saved.values };
}

export const catalogueRules = z.object({
  typeId: z.string().min(1, 'Choose a catalogue'),
  revision: z.number().int(),
  values: z.record(z.string(), z.unknown()),
});

/** The values as the backend takes them, for the revision whose fields these are. */
export function catalogueToSend(
  typed: CatalogueFormValues,
  fields: PropertyDefinition[],
): CatalogueValues {
  return {
    typeId: typed.typeId,
    revision: typed.revision,
    values: valuesToSend(fields, typed.values),
  };
}

/**
 * What the form holds when it turns to other fields: a newer revision of the same catalogue, or
 * another catalogue. A value entered for a field the new ones still have is kept by its name, a
 * field they add starts at its default, and what they no longer have is dropped.
 */
export function valuesForRevision(
  fields: PropertyDefinition[],
  entered: PropertyValues,
): PropertyValues {
  const values = initialValuesOf(fields);
  for (const field of fields) {
    if (field.name in entered) values[field.name] = entered[field.name];
  }
  return values;
}

/** A catalogue to choose from, as the picker shows it. */
export interface CatalogueChoice {
  id: string;
  name: string;
  latestRevision: number;
  /** Deleted since the listing took it: no longer listed, still the listing's. */
  deleted: boolean;
}

/** The listing's own catalogue, read by its id when the list no longer has it. */
export interface HeldCatalogue {
  id: string;
  name: string;
  latestRevision: number;
}

/**
 * The catalogues to choose from. A deleted one is not listed, but a listing that took it keeps
 * it: it stands first, marked.
 */
export function catalogueChoicesOf(
  listed: readonly ManagedTypeSummary[],
  held: HeldCatalogue | null,
): CatalogueChoice[] {
  const choices = listed.map((catalogue) => ({
    id: catalogue.id ?? '',
    name: catalogue.name ?? '',
    latestRevision: catalogue.latestRevision ?? 1,
    deleted: false,
  }));
  if (!held || choices.some((choice) => choice.id === held.id)) return choices;
  return [{ ...held, deleted: true }, ...choices];
}

/**
 * The backend's refusals without those of the properties whose value has changed since: what
 * was said about a value no longer stands once the value is another.
 */
export function withoutErrorsOfChanged(
  refused: PropertyErrors,
  before: PropertyValues,
  after: PropertyValues,
): PropertyErrors {
  const kept: Record<string, string> = {};
  for (const [path, message] of Object.entries(refused)) {
    const property = propertyOf(path);
    if (isSame(before[property], after[property])) kept[path] = message;
  }
  return kept;
}

/** The property a path begins at: `company` of `company.name`, `brands` of `brands[1]`. */
function propertyOf(path: string): string {
  return path.split(/[.[]/, 1)[0] ?? path;
}

/** Values are plain data, so their JSON tells them apart. */
function isSame(one: unknown, other: unknown): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}

/** The form's field that holds every value of the catalogue. */
const VALUES_FIELD: keyof CatalogueFormValues = 'values';

/**
 * The backend's refusal as the form is told it. The backend names a refused value by its
 * property, and the form knows the values only as one field: so what is refused of a field the
 * form shows is put at that one field. The field itself says the sentence (`PropertyErrors`), and
 * the form does not say the refusal a second time in a message. What is refused of a property no
 * field shows keeps its name, and is said in a message.
 */
export function refusalAtTheValues(
  refusal: ApiProblem,
  fields: readonly PropertyDefinition[],
): ApiProblem {
  const shown = new Set(fields.map((field) => field.name));
  return new ApiProblem({
    status: refusal.status,
    code: refusal.code,
    title: refusal.title,
    detail: refusal.detail,
    violations: refusal.violations.map((violation) =>
      violation.field !== null && shown.has(propertyOf(violation.field))
        ? { ...violation, field: VALUES_FIELD }
        : violation,
    ),
  });
}
