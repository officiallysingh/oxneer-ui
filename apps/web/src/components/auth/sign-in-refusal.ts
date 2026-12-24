/** What the sign-in page says about a refused sign-in, whatever the way of signing in. */
import { isApiProblem, type ApiProblem } from '@oxneer/api';

/**
 * The page's own sentence for each refusal the backend names by `code` (design brief, R1). The
 * backend's sentences are the framework's ("Bad credentials", "User is disabled"), so the page
 * writes its own. A wrong login name and a wrong password get one sentence: it never says which.
 */
const SENTENCE_OF_CODE: Record<string, string> = {
  'bad-credentials-exception': 'Invalid credentials. Check what you typed and try again.',
  'disabled-exception': 'This account is disabled. Contact your administrator.',
  'locked-exception': 'This account is locked. Contact your administrator.',
  'account-expired-exception': 'This account has expired. Contact your administrator.',
  'credentials-expired-exception': 'Your password has expired. Contact your administrator.',
};

/** The sentence for a refused sign-in. A code the page does not know is told in the backend's words. */
export function sentenceOfRefusedSignIn(problem: ApiProblem): string {
  return SENTENCE_OF_CODE[problem.code] ?? problem.detail;
}

/**
 * The proof was right (a password, a one-time code) and the account's email is not verified. No
 * sentence answers this: the person goes to the verification screen and signs in again after it.
 */
export function isEmailNotVerified(error: unknown): boolean {
  return isApiProblem(error) && error.is('email-id-not-verified-exception');
}
