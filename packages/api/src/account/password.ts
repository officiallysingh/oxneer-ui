/** A person's own password: set again after it was forgotten, without a session. */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';

/**
 * The one sentence of a write answer, as the platform words it for the person. Read from the
 * body as it comes: the backend's document declares another type for the answer of the code
 * call than the backend gives (BF-10-07).
 */
function sentenceOf(answer: unknown): string {
  const { successes } = answer as { successes?: unknown };
  const first = Array.isArray(successes) ? successes[0] : undefined;
  return typeof first === 'string' ? first : '';
}

/**
 * Sends a six-digit code to the email of the account with this username or email, and answers
 * the platform's sentence, which is the same for every login name: nothing says whether an
 * account exists. A mobile number gets that answer and no code.
 *
 * The code is of the kind of a sign-in code: one a minute and five an hour, counted together
 * (429 `otp-regeneration-too-early`, `otp-generation-limit-exhausted`), and none while the login
 * name is blocked (429 `otp-too-many-attempts`).
 */
export async function sendPasswordRecoveryCode(api: Api, loginName: string): Promise<string> {
  const answer = await api.POST('/api/v1/users/password-recovery/code', { body: { loginName } });
  return sentenceOf(dataOf(answer));
}

export type PasswordRecovery = Schemas['PasswordRecoveryRQ'];

/**
 * Sets the new password with the mailed code, and answers the platform's sentence. Every session
 * of the person is ended and none is opened: they sign in.
 *
 * A wrong, expired or used code, and a login name without an account, are the one 400
 * `password-recovery-code-invalid`; a password that breaks the rule is a 400 with its field and
 * costs no attempt; the fifth wrong code and all that follows for an hour is the 429
 * `otp-too-many-attempts`.
 */
export async function recoverPassword(api: Api, recovery: PasswordRecovery): Promise<string> {
  const answer = await api.POST('/api/v1/users/password-recovery', { body: recovery });
  return sentenceOf(dataOf(answer));
}
