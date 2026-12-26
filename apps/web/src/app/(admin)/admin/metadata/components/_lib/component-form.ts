/** The form of a component: its values, its rules, and how they become a request. */
import type { Component, ComponentChange, ComponentCreation } from '@oxneer/api';
import { z } from 'zod';

import { draftsOf } from '../../_lib/property-draft';
import {
  descriptionRule,
  nameRule,
  propertiesRule,
  propertiesToSend,
  tagsRule,
  type TemplateFormValues,
} from '../../_lib/template-form';

export type ComponentFormValues = TemplateFormValues;

export const NEW_COMPONENT: ComponentFormValues = {
  name: '',
  description: '',
  tags: [],
  properties: [],
};

export function componentValuesOf(component: Component): ComponentFormValues {
  return {
    name: component.name,
    description: component.description ?? '',
    tags: component.tags,
    properties: draftsOf(component.properties),
  };
}

/** The rules of the form. `saved` is what the form was filled from: a saved description stays. */
export function componentRules(saved: Pick<ComponentFormValues, 'description'>) {
  const hadDescription = saved.description.trim() !== '';

  return z.object({
    name: nameRule(),
    description: descriptionRule(hadDescription ? 'kept' : 'optional'),
    tags: tagsRule(),
    properties: propertiesRule(),
  });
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
