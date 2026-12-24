/** The address a person wants to change their email to: its rules, in the words of the form. */
import { z } from 'zod';

import { kindOfLoginName } from '@/components/auth/login-name';

function isSameAddress(one: string, other: string): boolean {
  return one.trim().toLowerCase() === other.trim().toLowerCase();
}

/** Whether another account has the address is never said here: only its code can tell. */
export function newEmailRules(currentEmail: string) {
  return z.object({
    emailId: z
      .string()
      .trim()
      .min(1, 'Enter the new email')
      .refine((email) => kindOfLoginName(email) === 'email', 'Enter a valid email address')
      .refine((email) => !isSameAddress(email, currentEmail), 'This is your email already'),
  });
}

export type NewEmailValues = z.infer<ReturnType<typeof newEmailRules>>;
