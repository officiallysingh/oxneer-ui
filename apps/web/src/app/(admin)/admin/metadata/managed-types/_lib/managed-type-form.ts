/** The forms of a managed type: their values, their rules, and how they become requests. */
import type {
  ManagedTypeChange,
  ManagedTypeCreation,
  ManagedTypeDetails,
  ManagedTypeKind,
  ManagedTypeProperties,
} from '@oxneer/api';
import { z } from 'zod';

import { draftsOf } from '../../_lib/property-draft';
import {
  DESCRIPTION_MAX,
  descriptionRule,
  NAME_MAX,
  nameRule,
  propertiesRule,
  propertiesToSend,
  tagsRule,
  type TemplateDetailsValues,
  type TemplateFieldsValues,
  type TemplateFormValues,
} from '../../_lib/template-form';

/** The note a save of the fields may carry. */
export const NOTE_MAX = 255;

export const NEW_TYPE: TemplateFormValues = { name: '', description: '', tags: [], properties: [] };

/** A type has a description: the backend refuses one without. */
const DETAILS_RULES = {
  name: nameRule(),
  description: descriptionRule('required'),
  tags: tagsRule(),
};

/** The form that creates a type holds the details and the fields. */
export const creationRules = z.object({ ...DETAILS_RULES, properties: propertiesRule() });
/** An existing type saves its details and its fields each on their own. */
export const detailsRules = z.object(DETAILS_RULES);
export const fieldsRules = z.object({ properties: propertiesRule() });

export function detailsValuesOf(type: ManagedTypeDetails): TemplateDetailsValues {
  return { name: type.name, description: type.description, tags: type.tags };
}

export function fieldsValuesOf(type: ManagedTypeDetails): TemplateFieldsValues {
  return { properties: draftsOf(type.properties) };
}

const COPY_OF_NAME = ' copy';
const COPY_OF_DESCRIPTION = ' (copy)';

/**
 * What the form that creates begins with when a type is duplicated: its fields and tags, and a
 * name and a description of its own, since no two types share either.
 */
export function copyValuesOf(type: ManagedTypeDetails): TemplateFormValues {
  return {
    name: type.name.slice(0, NAME_MAX - COPY_OF_NAME.length) + COPY_OF_NAME,
    description:
      type.description.slice(0, DESCRIPTION_MAX - COPY_OF_DESCRIPTION.length) + COPY_OF_DESCRIPTION,
    tags: type.tags,
    properties: draftsOf(type.properties),
  };
}

export function creationOf(kind: ManagedTypeKind, values: TemplateFormValues): ManagedTypeCreation {
  return {
    name: values.name,
    description: values.description,
    type: kind,
    ...(values.tags.length > 0 && { tags: values.tags }),
    properties: propertiesToSend(values.properties),
  };
}

/** Only the details that were changed. */
export function detailsChangeOf(
  values: TemplateDetailsValues,
  changed: readonly (keyof TemplateDetailsValues)[],
): ManagedTypeChange {
  const removesTags = changed.includes('tags') && values.tags.length === 0;
  return {
    // BF-50-09: the backend reads `tags: []` alone as a change of nothing and refuses it.
    ...((changed.includes('name') || removesTags) && { name: values.name }),
    ...(changed.includes('description') && { description: values.description }),
    ...(changed.includes('tags') && { tags: values.tags }),
  };
}

/** The fields as they are to be, whole, with the note when one was written. */
export function propertiesOf(values: TemplateFieldsValues, note: string): ManagedTypeProperties {
  const written = note.trim();
  return {
    properties: propertiesToSend(values.properties),
    ...(written && { note: written }),
  };
}
