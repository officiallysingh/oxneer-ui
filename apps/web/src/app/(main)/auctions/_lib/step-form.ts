/** What a form step asks, and what of a person's answers is sent. */
import type { PropertyDefinition, Step } from '@oxneer/api';

import { valuesToSend, type PropertyValues } from '@/lib/attributes/form-values';

/** Which form a form step asks for: the fields are read at this revision, which never changes. */
export interface FormOfStep {
  typeId: string;
  revision: number;
}

/** The form a step names, or null for a step that is no form. */
export function formOf(step: Step): FormOfStep | null {
  if (!('typeId' in step) || !step.typeId || typeof step.revision !== 'number') return null;
  return { typeId: step.typeId, revision: step.revision };
}

export interface AskedField {
  name: string;
  label: string;
  required: boolean;
}

/** What the form asks at its top, for someone who reads the step before they take part. */
export function askedOf(properties: readonly PropertyDefinition[]): AskedField[] {
  return properties.map((property) => ({
    name: property.name,
    label: property.label,
    required: property.required === true,
  }));
}

/**
 * The answers as the backend takes them, or null when nothing at all was answered. The backend
 * refuses a form without an answer in a sentence for a developer ("Request validation failed",
 * BF-40-08), so the form says it itself. A list the form has is always sent, empty too, and is
 * no answer by itself.
 */
export function answersToSend(
  properties: PropertyDefinition[],
  values: PropertyValues,
): PropertyValues | null {
  const answers = valuesToSend(properties, values);
  const isAnswered = Object.values(answers).some(
    (answer) => !(Array.isArray(answer) && answer.length === 0),
  );
  return isAnswered ? answers : null;
}
