/** The permission form: its values, its rules, and how they become a request. */
import type { Permission, PermissionChange } from '@oxneer/api';
import { z } from 'zod';

/**
 * What can be changed of a permission. Its name is the platform's, and what it brings along is
 * decided in the backend's code. The fields are named as the backend names them.
 */
export interface PermissionFormValues {
  label: string;
  description: string;
}

export type PermissionFormField = keyof PermissionFormValues;

/** DOM id of a field's input; its wrapper is `${fieldId(f)}-field`. */
export const fieldId = (field: PermissionFormField) => `permission-${field}`;

export const FIELD_LABELS: Record<PermissionFormField, string> = {
  label: 'Label',
  description: 'Description',
};

// The backend's rules (`PermissionUpdationRQ`). It answers a label it refuses with the regular
// expression itself (BF-50-03), so the form says each rule in a sentence first. Unlike a role's
// label, a permission's takes no apostrophe.
const TEXT_MIN = 3;
const TEXT_MAX = 255;
const LABEL_PATTERN = /^[a-zA-Z0-9 .,&()/\-_]+$/;

function ruledText(label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(TEXT_MIN, `${label} needs at least ${TEXT_MIN} characters`)
    .max(TEXT_MAX, `${label} can have at most ${TEXT_MAX} characters`);
}

export const permissionRules = z.object({
  label: ruledText('Label').regex(
    LABEL_PATTERN,
    'Use letters, numbers, spaces and . , & ( ) / - _ only',
  ),
  // An empty description counts as not sent, so one that is there cannot be taken away.
  description: ruledText('Description'),
});

export function permissionToFormValues(permission: Permission): PermissionFormValues {
  return { label: permission.label, description: permission.description };
}

/** The request that changes the permission: only what differs from the saved one. */
export function permissionChange(
  values: PermissionFormValues,
  saved: PermissionFormValues,
): PermissionChange {
  const change: PermissionChange = {};
  if (values.label !== saved.label) change.label = values.label;
  if (values.description !== saved.description) change.description = values.description;
  return change;
}
