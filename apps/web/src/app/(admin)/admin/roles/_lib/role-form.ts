/** The role form: its values, its rules, and how they become a request. */
import type { Role, RoleChange, RoleCreation } from '@oxneer/api';
import { z } from 'zod';

/**
 * What the form holds. The fields are named as the backend names them, so that a violation it
 * answers is shown at its field without a table of names.
 */
export interface RoleFormValues {
  label: string;
  /** Chosen once, at creation. */
  name: string;
  description: string;
  /** Ids, in a fixed order, so that the same choice is the same value. */
  permissions: string[];
}

export type RoleFormField = keyof RoleFormValues;

/** DOM id of a field's input; its wrapper is `${fieldId(f)}-field`. */
export const fieldId = (field: RoleFormField) => `role-${field}`;

export const NEW_ROLE: RoleFormValues = { label: '', name: '', description: '', permissions: [] };

const FIELD_LABELS: Record<RoleFormField, string> = {
  label: 'Label',
  name: 'Name',
  description: 'Description',
  permissions: 'Permissions',
};

/** The order the fields have in the form, which is the order of the error summary. */
const FIELD_ORDER: RoleFormField[] = ['label', 'name', 'description', 'permissions'];

// The backend's rules (`RoleCreationRQ`). It answers a name or a label it refuses with the
// regular expression itself (BF-50-01), so the form says each rule in a sentence first.
const TEXT_MIN = 3;
const TEXT_MAX = 255;
const NAME_PATTERN = /^[A-Za-z._-]+$/;
const LABEL_PATTERN = /^[a-zA-Z0-9 .,&()'/\-_]+$/;

function ruledText(label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(TEXT_MIN, `${label} needs at least ${TEXT_MIN} characters`)
    .max(TEXT_MAX, `${label} can have at most ${TEXT_MAX} characters`);
}

const roleRulesOfEveryRole = z.object({
  label: ruledText('Label').regex(
    LABEL_PATTERN,
    'Use letters, numbers, spaces and . , & ( ) ’ / - _ only',
  ),
  name: ruledText('Name').regex(
    NAME_PATTERN,
    'Use letters, dots, hyphens and underscores, like auction.manager. No numbers.',
  ),
  description: ruledText('Description'),
  permissions: z.array(z.string()).min(1, 'Choose at least one permission'),
});

/** What no two roles may share (BF-00-45: the description too). */
export type UniqueRoleField = 'name' | 'label' | 'description';

const UNIQUE_FIELDS: UniqueRoleField[] = ['name', 'label', 'description'];

const TAKEN: Record<UniqueRoleField, string> = {
  name: 'A role with this name already exists',
  label: 'Another role has this label',
  description: 'Another role has this description. Describe this one in other words.',
};

/** The sentence for a field whose value another role has. */
export const takenMessage = (field: UniqueRoleField) => TAKEN[field];

/** Which of the unique fields hold a value one of the other roles has. */
export function takenFields(
  values: Pick<RoleFormValues, UniqueRoleField>,
  others: readonly Pick<Role, UniqueRoleField>[],
): UniqueRoleField[] {
  return UNIQUE_FIELDS.filter((field) => {
    const typed = values[field].trim();
    return typed !== '' && others.some((other) => other[field] === typed);
  });
}

/**
 * The rules of the form. `others` are the roles this one must differ from: all of them for a new
 * role, all but itself for a role that is changed.
 */
export function roleRules(others: readonly Pick<Role, UniqueRoleField>[]) {
  return roleRulesOfEveryRole.superRefine((values, context) => {
    for (const field of takenFields(values, others)) {
      context.addIssue({ code: 'custom', path: [field], message: TAKEN[field] });
    }
  });
}

/** "Auction Manager 2" → "auction.manager": a name takes letters only. */
export function nameFromLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

const idsInOrder = (records: readonly { id: string }[] | null | undefined) =>
  (records ?? []).map((record) => record.id).sort();

export function roleToFormValues(role: Role): RoleFormValues {
  return {
    label: role.label,
    name: role.name,
    description: role.description,
    permissions: idsInOrder(role.permissions),
  };
}

/** A new role that starts as a copy of another: everything but what must be unique. */
export function copyOf(role: Role): Partial<RoleFormValues> {
  return { label: `${role.label} copy`, permissions: idsInOrder(role.permissions) };
}

export function roleCreation(values: RoleFormValues): RoleCreation {
  return {
    name: values.name,
    label: values.label,
    description: values.description,
    permissions: values.permissions,
  };
}

/** The request that changes the role: only what was changed. The name is never changed. */
export function roleChange(values: RoleFormValues, changed: readonly RoleFormField[]): RoleChange {
  const change: RoleChange = {};
  if (changed.includes('label')) change.label = values.label;
  if (changed.includes('description')) change.description = values.description;
  if (changed.includes('permissions')) change.permissions = values.permissions;
  return change;
}

/** The form's errors in the order of its fields, as `FormErrorSummary` takes them. */
export function orderedErrors(errors: Partial<Record<RoleFormField, { message?: string }>>) {
  return FIELD_ORDER.flatMap((field) => {
    const message = errors[field]?.message;
    if (!message) return [];
    return [{ fieldId: `${fieldId(field)}-field`, label: FIELD_LABELS[field], message }];
  });
}

/** The permissions a change adds to and takes from the saved ones. */
export function permissionChanges(saved: readonly string[], chosen: readonly string[]) {
  const savedIds = new Set(saved);
  const chosenIds = new Set(chosen);
  return {
    added: chosen.filter((id) => !savedIds.has(id)),
    removed: saved.filter((id) => !chosenIds.has(id)),
  };
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
