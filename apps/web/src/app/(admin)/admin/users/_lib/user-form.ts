/** The user form: its values, its rules, and how they become a request. */
import type { User, UserChange, UserCreation } from '@oxneer/api';
import { z } from 'zod';

import {
  MOBILE_ERROR,
  MOBILE_PATTERN,
  PERSON_NAME_PATTERN,
  USERNAME_ERROR,
  USERNAME_PATTERN,
} from '@/lib/validation';

export type UserFormMode = 'create' | 'edit';

/**
 * What the form holds. The fields are named as the backend names them, so that a violation it
 * answers is shown at its field without a table of names.
 */
export interface UserFormValues {
  username: string;
  firstName: string;
  lastName: string;
  emailId: string;
  mobileNo: string;
  /** null: the picture stays as it is. An empty text: it is taken away. Otherwise the new picture, as a data URL. */
  profilePicture: string | null;
  enabled: boolean;
  /** False while the account is locked. An administrator can unlock it, never lock it. */
  accountNonLocked: boolean;
  mobileNoVerified: boolean;
  promptChangePassword: boolean;
  /** Ids, in a fixed order, so that the same choice is the same value. */
  roles: string[];
  permissions: string[];
}

export type UserFormField = keyof UserFormValues;

/** DOM id of a field's input; its wrapper is `${fieldId(f)}-field`. */
export const fieldId = (field: UserFormField) => `user-${field}`;

export const NEW_USER: UserFormValues = {
  username: '',
  firstName: '',
  lastName: '',
  emailId: '',
  mobileNo: '',
  profilePicture: null,
  enabled: true,
  accountNonLocked: true,
  mobileNoVerified: false,
  promptChangePassword: true,
  roles: [],
  permissions: [],
};

export const FIELD_LABELS: Record<UserFormField, string> = {
  username: 'Username',
  firstName: 'First name',
  lastName: 'Last name',
  emailId: 'Email',
  mobileNo: 'Mobile',
  profilePicture: 'Photo',
  enabled: 'Enabled',
  accountNonLocked: 'Unlock account',
  mobileNoVerified: 'Mobile verified',
  promptChangePassword: 'Ask to change the password',
  roles: 'Roles',
  permissions: 'Additional permissions',
};

/** The order the fields have in the form, which is the order of the error summary. */
const FIELD_ORDER: UserFormField[] = [
  'profilePicture',
  'firstName',
  'lastName',
  'username',
  'emailId',
  'mobileNo',
  'roles',
  'permissions',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The backend checks the same rules, but answers a name or a mobile number it refuses with the
// regular expression itself (BF-00-21). So the form says each rule in a sentence first.
function personName(label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(2, `${label} needs at least 2 letters`)
    .max(100, `${label} can have at most 100 letters`)
    .regex(PERSON_NAME_PATTERN, 'Use letters only, with one space between names');
}

const userRules = z.object({
  username: z.string().trim(),
  firstName: personName('First name'),
  lastName: personName('Last name'),
  emailId: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .regex(EMAIL_PATTERN, 'Enter a valid email, like name@example.com'),
  mobileNo: z
    .string()
    .trim()
    .refine((mobileNo) => mobileNo === '' || MOBILE_PATTERN.test(mobileNo), MOBILE_ERROR),
  profilePicture: z.string().nullable(),
  enabled: z.boolean(),
  accountNonLocked: z.boolean(),
  mobileNoVerified: z.boolean(),
  promptChangePassword: z.boolean(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
});

/** The rules of a new user: those of every user, and a username, which is chosen once. */
export const newUserRules = userRules.extend({
  username: z
    .string()
    .trim()
    .min(1, 'Username is required')
    .regex(USERNAME_PATTERN, USERNAME_ERROR),
});

/**
 * The rules of a change, which depend on what is saved (`held`): three things the backend can
 * replace but not take away, and a new mobile number, which is never a verified one.
 */
export function userChangeRules(held: UserFormValues) {
  return userRules
    .superRefine((values, context) => {
      const refuse = (field: UserFormField, message: string) =>
        context.addIssue({ code: 'custom', path: [field], message });

      // `mobileNo: ""` is refused, and nothing else means "none" (BF-00-40).
      if (held.mobileNo !== '' && values.mobileNo === '') {
        refuse('mobileNo', 'A mobile number can be replaced, but not removed');
      }
      // The backend reads an empty list as "not sent", so the last one stays (BF-00-39).
      if (held.roles.length > 0 && values.roles.length === 0) {
        refuse('roles', 'The last role cannot be removed yet. Choose another role in its place.');
      }
      if (held.permissions.length > 0 && values.permissions.length === 0) {
        refuse('permissions', 'The last permission cannot be removed yet. Leave one.');
      }
    })
    .transform((values) => ({
      ...values,
      // The backend marks a changed number as not verified, whatever is sent with it.
      mobileNoVerified: values.mobileNo === held.mobileNo && values.mobileNoVerified,
    }));
}

const idsInOrder = (records: readonly { id: string }[] | null | undefined) =>
  (records ?? []).map((record) => record.id).sort();

export function userToFormValues(user: User): UserFormValues {
  return {
    username: user.username,
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    emailId: user.emailId,
    mobileNo: user.mobileNo ?? '',
    profilePicture: null,
    enabled: user.enabled,
    accountNonLocked: user.accountNonLocked,
    mobileNoVerified: user.mobileNoVerified,
    promptChangePassword: user.promptChangePassword,
    roles: idsInOrder(user.roles),
    permissions: idsInOrder(user.permissions),
  };
}

/**
 * The request that creates the user. Roles and permissions are sent only by a viewer who may
 * give them: from anyone else the backend refuses a request that carries either.
 */
export function userCreation(values: UserFormValues, mayGiveAccess: boolean): UserCreation {
  const creation: UserCreation = {
    username: values.username,
    emailId: values.emailId,
    firstName: values.firstName,
    lastName: values.lastName,
    enabled: values.enabled,
  };
  if (values.mobileNo !== '') creation.mobileNo = values.mobileNo;
  if (values.profilePicture) creation.profilePicture = values.profilePicture;
  if (mayGiveAccess && values.roles.length > 0) creation.roles = values.roles;
  if (mayGiveAccess && values.permissions.length > 0) creation.permissions = values.permissions;
  return creation;
}

/** The request that changes the user: only what was changed. */
export function userChange(values: UserFormValues, changed: readonly UserFormField[]): UserChange {
  const change: UserChange = {};
  for (const field of changed) {
    switch (field) {
      case 'firstName':
      case 'lastName':
      case 'emailId':
      case 'mobileNo':
        change[field] = values[field];
        break;
      case 'enabled':
      case 'mobileNoVerified':
      case 'promptChangePassword':
        change[field] = values[field];
        break;
      case 'roles':
      case 'permissions':
        change[field] = values[field];
        break;
      case 'profilePicture':
        // An empty text takes the picture away.
        if (values.profilePicture !== null) change.profilePicture = values.profilePicture;
        break;
      case 'accountNonLocked':
        if (values.accountNonLocked) change.unlock = true;
        break;
      case 'username':
        // Chosen once, at creation.
        break;
    }
  }
  return change;
}

/** The form's errors in the order of its fields, as `FormErrorSummary` takes them. */
export function orderedErrors(errors: Partial<Record<UserFormField, { message?: string }>>) {
  return FIELD_ORDER.flatMap((field) => {
    const message = errors[field]?.message;
    if (!message) return [];
    return [{ fieldId: `${fieldId(field)}-field`, label: FIELD_LABELS[field], message }];
  });
}

/** A few valid usernames built from the person's name. */
export function suggestUsernames(firstName: string, lastName: string): string[] {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  const f = clean(firstName);
  const l = clean(lastName);
  if (!f) return [];
  const candidates = l ? [`${f}.${l}`, `${f[0]}${l}`, `${f}${l[0]}`, `${f}.${l[0]}`] : [f];
  return [...new Set(candidates)].filter((c) => USERNAME_PATTERN.test(c));
}
