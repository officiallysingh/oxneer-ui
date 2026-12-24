/**
 * What a screen says when a one-time code is refused. The sign-in codes (`otp-…`) and the
 * verification codes (`verification-code-…`) are two families with the same cases.
 */
import { isApiProblem, type ApiProblem } from '@oxneer/api';

import { isRoutedProblem } from '@/lib/problem-routing';

const WRONG = 'That code is not right. Check the email and try again.';
const EXPIRED = 'This code has expired. Send a new one.';

/** The screens' own words (design brief, R2 and R3). Every other case keeps the platform's. */
const SENTENCE_OF_CODE: Record<string, string> = {
  'invalid-otp': WRONG,
  'invalid-verification-code': WRONG,
  'otp-expired': EXPIRED,
  'verification-code-expired': EXPIRED,
  'code-by-sms-not-available': 'Codes are sent by email only. Enter your username or email.',
};

/** Asked for too soon, too often, or blocked after wrong codes: the platform's sentence says for how long. */
const WAITS = [
  'otp-regeneration-too-early',
  'otp-generation-limit-exhausted',
  'otp-too-many-attempts',
  'verification-code-regeneration-too-early',
  'verification-code-generation-limit-exhausted',
  'verification-code-too-many-attempts',
];

const TOO_SOON = ['otp-regeneration-too-early', 'verification-code-regeneration-too-early'];

/** The sentence for a refused code or a refused request for one, or null when the refusal is about something else. */
export function sentenceOfCodeProblem(problem: ApiProblem): string | null {
  if (WAITS.includes(problem.code)) return problem.detail;
  return SENTENCE_OF_CODE[problem.code] ?? null;
}

const UNEXPECTED = 'That did not work. Try again.';

/**
 * What a screen says when asking for a code or checking one failed: the sentence of the code's
 * refusal, else the platform's own. Nothing for a problem the app takes care of itself.
 */
export function sentenceOfFailedCode(error: unknown): string | null {
  if (error === null || isRoutedProblem(error)) return null;
  if (isApiProblem(error)) return sentenceOfCodeProblem(error) ?? error.detail;
  return UNEXPECTED;
}

/**
 * A code was asked for less than a minute after the last one. The answer says "after 1 Minute"
 * and gives no time a screen could count down from (BF-10-04), so the screen waits a whole minute.
 */
export function isAskedTooSoon(error: unknown): boolean {
  return isApiProblem(error) && TOO_SOON.includes(error.code);
}
