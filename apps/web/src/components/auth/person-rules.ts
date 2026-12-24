/** The rules of a person's names and mobile number, in the words of a form. */
import { z } from 'zod';

import { MOBILE_ERROR, MOBILE_PATTERN, PERSON_NAME_PATTERN } from '@/lib/validation';

// The backend holds the same rules, and answers a broken one with its regular expression
// (BF-00-21). So a form says each rule in a sentence first.
export function personName(label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(2, `${label} needs at least 2 letters`)
    .max(100, `${label} can have at most 100 letters`)
    .regex(PERSON_NAME_PATTERN, 'Use letters only, with one space between names');
}

/** A mobile number, or none. No code is sent to it. */
export const optionalMobile = z
  .string()
  .trim()
  .refine((mobileNo) => mobileNo === '' || MOBILE_PATTERN.test(mobileNo), MOBILE_ERROR);
