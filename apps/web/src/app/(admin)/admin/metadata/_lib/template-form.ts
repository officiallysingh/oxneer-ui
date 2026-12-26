/**
 * What the forms of the templates share (a component, a catalogue, a form): the values of the
 * details and of the fields, the backend's rules for them, and what a refused form says.
 */
import { propertyToSend } from '@oxneer/api';
import type { FieldErrors } from 'react-hook-form';
import { z } from 'zod';

import type { FormErrorItem } from '@/components/common/admin/FormErrorSummary';

import { fieldIdOf, fieldTrailOf } from './places';
import { definitionsOf, type PropertyDraft } from './property-draft';
import { draftProblems } from './property-problems';

export interface TemplateDetailsValues {
  name: string;
  description: string;
  tags: string[];
}

export interface TemplateFieldsValues {
  /** The fields, as the editor holds them. */
  properties: PropertyDraft[];
}

export type TemplateFormValues = TemplateDetailsValues & TemplateFieldsValues;

// The backend's rules, the same for components and managed types.
export const NAME_MAX = 50;
const NAME_MIN = 3;
export const DESCRIPTION_MAX = 255;
const DESCRIPTION_MIN = 5;
export const TAGS_MAX = 5;
const TAG_PATTERN = /^[a-zA-Z0-9]+( [a-zA-Z0-9]+)*$/;
const TAG_MIN = 2;
const TAG_MAX = 10;

export function nameRule() {
  return z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .min(NAME_MIN, `At least ${NAME_MIN} characters`)
    .max(NAME_MAX, `${NAME_MAX} characters at most`);
}

/**
 * `required`: a catalogue or a form has one. `optional`: a component may have none. `kept`: a
 * component that was saved with one, where it can be replaced and not removed, since the backend
 * takes no empty one and reads a missing one as "leave it".
 */
export type DescriptionDemand = 'required' | 'optional' | 'kept';

const EMPTY_DESCRIPTION: Record<DescriptionDemand, string | null> = {
  required: 'Enter a description',
  optional: null,
  kept: 'A description can be replaced, not removed',
};

export function descriptionRule(demand: DescriptionDemand) {
  const refusalOfNone = EMPTY_DESCRIPTION[demand];
  return z
    .string()
    .trim()
    .refine((text) => text !== '' || refusalOfNone === null, refusalOfNone ?? '')
    .refine(
      (text) => text === '' || text.length >= DESCRIPTION_MIN,
      `At least ${DESCRIPTION_MIN} characters`,
    )
    .max(DESCRIPTION_MAX, `${DESCRIPTION_MAX} characters at most`);
}

export function tagsRule() {
  return z.array(z.string()).superRefine((tags, context) => {
    const problem = tagsProblem(tags);
    if (problem) context.addIssue({ code: 'custom', message: problem });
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

/** At least one field, and each field as the backend takes it: every problem at its own place. */
export function propertiesRule() {
  return z.array(z.custom<PropertyDraft>()).superRefine((drafts, context) => {
    if (drafts.length === 0) {
      context.addIssue({ code: 'custom', message: 'Add at least one field' });
    }
    // Relative to this list.
    for (const { path, message } of draftProblems(drafts, [])) {
      context.addIssue({ code: 'custom', path, message });
    }
  });
}

/** The fields as a request sends them. */
export function propertiesToSend(drafts: readonly PropertyDraft[]) {
  return definitionsOf(drafts).map(propertyToSend);
}

/** The ids of a form's own inputs, which the summary of a refused form links to. */
export const TEMPLATE_FIELD_IDS = {
  name: 'template-name',
  description: 'template-description',
  tags: 'template-tags',
  properties: fieldIdOf('properties'),
} as const;

const DETAIL_LABELS = { name: 'Name', description: 'Description', tags: 'Tags' } as const;

/** What is wrong with the details, in the order of the screen, each with the field to jump to. */
export function detailsErrorItems(errors: FieldErrors<TemplateDetailsValues>): FormErrorItem[] {
  const items: FormErrorItem[] = [];
  for (const field of ['name', 'description', 'tags'] as const) {
    const message = errors[field]?.message;
    if (message) {
      items.push({ fieldId: TEMPLATE_FIELD_IDS[field], label: DETAIL_LABELS[field], message });
    }
  }
  return items;
}

/** What is wrong with the fields. Their problems are read from the values, as the rules read them. */
export function fieldsErrorItems(
  errors: FieldErrors<TemplateFieldsValues>,
  properties: readonly PropertyDraft[],
): FormErrorItem[] {
  const items: FormErrorItem[] = [];
  if (properties.length === 0 && errors.properties?.message) {
    items.push({
      fieldId: TEMPLATE_FIELD_IDS.properties,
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

/** What is wrong with a form that holds both, the details first. */
export function templateErrorItems(
  errors: FieldErrors<TemplateFormValues>,
  properties: readonly PropertyDraft[],
): FormErrorItem[] {
  return [...detailsErrorItems(errors), ...fieldsErrorItems(errors, properties)];
}
