/** What the sign-in page says when a sign-in did not work, whatever the way of signing in. */
import { isApiProblem } from '@oxneer/api';

import { sentenceOfCodeProblem } from '@/components/auth/code-problems';
import { isEmailNotVerified, sentenceOfRefusedSignIn } from '@/components/auth/sign-in-refusal';
import { isRoutedProblem } from '@/lib/problem-routing';

/** The browser took the sign-in but sends no session back: it does not keep the API's cookie. */
export class SessionNotKept extends Error {
  constructor() {
    super('You signed in, but this browser did not keep the session. Allow cookies and try again.');
    this.name = 'SessionNotKept';
  }
}

const UNEXPECTED = 'Sign-in failed. Try again.';

/**
 * The sentence for a failed sign-in or a failed request for a code. Nothing for an unverified
 * email: the person is on the way to the verification screen, which says it. Nothing either for
 * a problem the app takes care of itself.
 */
export function sentenceOfFailedSignIn(error: unknown): string | null {
  if (error === null || isRoutedProblem(error) || isEmailNotVerified(error)) return null;
  if (isApiProblem(error)) return sentenceOfCodeProblem(error) ?? sentenceOfRefusedSignIn(error);
  return error instanceof SessionNotKept ? error.message : UNEXPECTED;
}
