/** The details a person registers with: their rules, in the words of the form, and the request. */
import type { Availability, Registration } from '@oxneer/api';
import { z } from 'zod';

import {
  PASSWORD_ERROR,
  PASSWORD_PATTERN,
  USERNAME_ERROR,
  USERNAME_PATTERN,
} from '@/lib/validation';

import { optionalMobile, personName } from './person-rules';

export const registrationRules = z.object({
  firstName: personName('First name'),
  lastName: personName('Last name'),
  username: z.string().trim().min(1, 'Choose a username').regex(USERNAME_PATTERN, USERNAME_ERROR),
  mobileNo: optionalMobile,
  password: z.string().min(1, 'Choose a password').regex(PASSWORD_PATTERN, PASSWORD_ERROR),
});

export type RegistrationValues = z.infer<typeof registrationRules>;
export type RegistrationField = keyof RegistrationValues;

export const NO_DETAILS: RegistrationValues = {
  firstName: '',
  lastName: '',
  username: '',
  mobileNo: '',
  password: '',
};

/** An email proven by its code or by Google, and the ticket that says so to the registration. */
export interface ProvenEmail {
  email: string;
  registrationTicket: string;
}

export function registrationOf(
  values: RegistrationValues,
  proof: ProvenEmail,
  /** A picture as a data URL (the one Google has of the person), or none. */
  profilePicture: string | null = null,
): Registration {
  const mobileNo = values.mobileNo.trim();
  return {
    username: values.username.trim(),
    emailId: proof.email,
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    // Left out when there is none: an empty mobile number is refused.
    ...(mobileNo === '' ? {} : { mobileNo }),
    password: values.password,
    ...(profilePicture ? { profilePicture } : {}),
    registrationTicket: proof.registrationTicket,
  };
}

/** The two details nobody else may have, asked about while the person types. */
export type CheckedField = 'username' | 'mobileNo';
/** `idle`: nothing checkable is typed, or the question could not be asked. */
export type AvailabilityState = 'idle' | 'checking' | Availability;

const NOT_FREE: Record<CheckedField, Partial<Record<Availability, string>>> = {
  username: {
    taken: 'This username is taken',
    reserved: 'This username is not available',
  },
  mobileNo: { taken: 'This mobile number is already registered' },
};

/** What the field says when its value cannot be registered. */
export function sentenceOfAvailability(
  field: CheckedField,
  availability: AvailabilityState,
): string | null {
  if (availability === 'idle' || availability === 'checking') return null;
  return NOT_FREE[field][availability] ?? null;
}
