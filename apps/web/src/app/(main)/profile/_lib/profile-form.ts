/** The details a person changes of themselves: the form's values, their rules, and the request. */
import type { OwnProfileChange, SessionInfo } from '@oxneer/api';
import { z } from 'zod';

import { optionalMobile, personName } from '@/components/auth/person-rules';

const typedValues = z.object({
  firstName: z.string(),
  lastName: z.string(),
  mobileNo: z.string(),
  /**
   * Null while the saved picture stays, an empty text once it is taken away, and a data URL when
   * a new one is chosen.
   */
  profilePicture: z.string().nullable(),
});

export type ProfileValues = z.infer<typeof typedValues>;
type TextField = 'firstName' | 'lastName' | 'mobileNo';

const TEXT_RULES: Record<TextField, z.ZodType<string>> = {
  firstName: personName('First name'),
  lastName: personName('Last name'),
  mobileNo: optionalMobile,
};
const TEXT_FIELDS = Object.keys(TEXT_RULES) as TextField[];

/** The form as the backend holds the person now. */
export function profileValuesOf(user: SessionInfo): ProfileValues {
  return {
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    mobileNo: user.mobileNo ?? '',
    profilePicture: null,
  };
}

/**
 * The rules, for a form that started from `saved`. Only what the person changed is judged: an
 * account made before a rule existed can still change the rest.
 */
export function profileRules(saved: ProfileValues) {
  return typedValues.superRefine((typed, context) => {
    const refuse = (field: TextField, message: string) =>
      context.addIssue({ code: 'custom', path: [field], message });

    for (const field of TEXT_FIELDS) {
      const value = typed[field].trim();
      if (value === saved[field]) continue;
      // `mobileNo: ""` is refused, and nothing else means "none" (BF-10-09).
      if (field === 'mobileNo' && value === '') {
        refuse(field, 'A mobile number can be replaced, but not removed');
        continue;
      }
      const judged = TEXT_RULES[field].safeParse(value);
      const brokenRule = judged.success ? undefined : judged.error.issues[0];
      if (brokenRule) refuse(field, brokenRule.message);
    }
  });
}

/** What differs from `saved`, as the backend takes it. Empty when nothing was changed. */
export function profileChangeOf(values: ProfileValues, saved: ProfileValues): OwnProfileChange {
  const change: OwnProfileChange = {};
  for (const field of TEXT_FIELDS) {
    const value = values[field].trim();
    if (value !== saved[field]) change[field] = value;
  }
  if (values.profilePicture !== null) change.profilePicture = values.profilePicture;
  return change;
}

export function hasChange(change: OwnProfileChange): boolean {
  return Object.keys(change).length > 0;
}

/** "Asha Rao", or the username of a person without a name. */
export function displayNameOf(user: SessionInfo): string {
  return [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username;
}

export function initialsOf(firstName: string, lastName: string): string | undefined {
  return `${firstName.trim()[0] ?? ''}${lastName.trim()[0] ?? ''}`.toUpperCase() || undefined;
}
