/** The form of a component: its values, its rules, and how they become a request. */
import {
  propertyToSend,
  type Component,
  type ComponentChange,
  type ComponentCreation,
} from '@oxneer/api';
import type { FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import type { FormErrorItem } from '@/components/common/admin/FormErrorSummary';

import { definitionsOf, draftsOf, type PropertyDraft } from '../../_lib/property-draft';
import { fieldIdOf, fieldTrailOf } from '../../_lib/places';
import { draftProblems } from '../../_lib/property-problems';

export interface ComponentFormValues {
  name: string;
  description: string;
  tags: string[];
  /** The fields, as the editor holds them. */
  properties: PropertyDraft[];
}

export const NEW_COMPONENT: ComponentFormValues = {
  name: '',
  description: '',
  tags: [],
  properties: [],
};

// The backend's rules (`ComponentCreationRQ`, `ComponentUpdationRQ`).
export const NAME_MAX = 50;
const NAME_MIN = 3;
export const DESCRIPTION_MAX = 255;
const DESCRIPTION_MIN = 5;
export const TAGS_MAX = 5;
const TAG_PATTERN = /^[a-zA-Z0-9]+( [a-zA-Z0-9]+)*$/;
const TAG_MIN = 2;
const TAG_MAX = 10;

export function componentValuesOf(component: Component): ComponentFormValues {
  return {
    name: component.name,
    description: component.description ?? '',
    tags: component.tags,
    properties: draftsOf(component.properties),
  };
}

/**
 * The rules of the form. `saved` is what the form was filled from: a description that is saved
 * can be replaced and not removed, since the backend takes no empty one and reads a missing one
 * as "leave it".
 */
export function componentRules(saved: Pick<ComponentFormValues, 'description'>) {
  const hadDescription = saved.description.trim() !== '';

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter a name')
      .min(NAME_MIN, `At least ${NAME_MIN} characters`)
      .max(NAME_MAX, `${NAME_MAX} characters at most`),
    description: z
      .string()
      .trim()
      .refine(
        (text) => text !== '' || !hadDescription,
        'A description can be replaced, not removed',
      )
      .refine(
        (text) => text === '' || text.length >= DESCRIPTION_MIN,
        `At least ${DESCRIPTION_MIN} characters`,
      )
      .max(DESCRIPTION_MAX, `${DESCRIPTION_MAX} characters at most`),
    tags: z.array(z.string()).superRefine((tags, context) => {
      const problem = tagsProblem(tags);
      if (problem) context.addIssue({ code: 'custom', message: problem });
    }),
    properties: z.array(z.custom<PropertyDraft>()).superRefine((drafts, context) => {
      if (drafts.length === 0) {
        context.addIssue({ code: 'custom', message: 'Add at least one field' });
      }
      // Each problem at its own place, relative to this list.
      for (const { path, message } of draftProblems(drafts, [])) {
        context.addIssue({ code: 'custom', path, message });
      }
    }),
  });
}

function tagsProblem(tags: readonly string[]): string | null {
  if (tags.length > TAGS_MAX) return `${TAGS_MAX} tags at most`;
  const refused = tags.filter(
    (tag) => tag.length < TAG_MIN || tag.length > TAG_MAX || !TAG_PATTERN.test(tag),
  );
  if (refused.length === 0) return null;
  const named = new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(
    refused.map((tag) => `“${tag}”`),
  );
  return `${named} cannot be ${refused.length === 1 ? 'a tag' : 'tags'}: a tag takes ${TAG_MIN} to ${TAG_MAX} letters or digits, its words one space apart`;
}

function propertiesToSend(drafts: readonly PropertyDraft[]) {
  return definitionsOf(drafts).map(propertyToSend);
}

export function componentCreationOf(values: ComponentFormValues): ComponentCreation {
  return {
    name: values.name,
    ...(values.description && { description: values.description }),
    ...(values.tags.length > 0 && { tags: values.tags }),
    properties: propertiesToSend(values.properties),
  };
}

/** Only the fields that were changed. */
export function componentChangeOf(
  values: ComponentFormValues,
  changed: readonly (keyof ComponentFormValues)[],
): ComponentChange {
  const removesTags = changed.includes('tags') && values.tags.length === 0;
  return {
    // BF-50-09: the backend reads `tags: []` alone as a change of nothing and refuses it.
    ...((changed.includes('name') || removesTags) && { name: values.name }),
    ...(changed.includes('description') && { description: values.description }),
    ...(changed.includes('tags') && { tags: values.tags }),
    ...(changed.includes('properties') && { properties: propertiesToSend(values.properties) }),
  };
}

/** The ids of the form's own inputs, which the summary of a refused form links to. */
export const COMPONENT_FIELD_IDS = {
  name: 'component-name',
  description: 'component-description',
  tags: 'component-tags',
  properties: fieldIdOf('properties'),
} as const;

const DETAIL_LABELS = { name: 'Name', description: 'Description', tags: 'Tags' } as const;

/**
 * What is wrong with the form, in the order of the screen, each with the field to jump to. The
 * problems of the fields are read from the values, as the rules read them.
 */
export function componentErrorItems(
  errors: FieldErrors<ComponentFormValues>,
  properties: readonly PropertyDraft[],
): FormErrorItem[] {
  const items: FormErrorItem[] = [];
  for (const field of ['name', 'description', 'tags'] as const) {
    const message = errors[field]?.message;
    if (message)
      items.push({ fieldId: COMPONENT_FIELD_IDS[field], label: DETAIL_LABELS[field], message });
  }
  if (properties.length === 0 && errors.properties?.message) {
    items.push({
      fieldId: COMPONENT_FIELD_IDS.properties,
      label: 'Fields',
      message: errors.properties.message,
    });
  }
  for (const { path, message } of draftProblems(properties)) {
    items.push({
      fieldId: fieldIdOf(path.join('.')),
      label: fieldTrailOf(properties, path) || 'Fields',
      message,
    });
  }
  return items;
}
