/**
 * The codes that prove an email, asked for and checked without a session: before a registration,
 * and for an account whose email is not verified. (A signed-in person's changed email has a call
 * of its own.)
 */
import type { Api } from '../client';
import { dataOf } from '../versioned';

/**
 * Sends a six-digit code to the email. The backend answers every address alike, whether it has
 * an account or not. A code asked for too soon or too often is a 429
 * (`verification-code-regeneration-too-early`, `verification-code-generation-limit-exhausted`,
 * `verification-code-too-many-attempts`); a mobile number is the 400 `code-by-sms-not-available`.
 */
export async function sendVerificationCode(api: Api, email: string): Promise<void> {
  await api.POST('/api/v1/verification-codes/generate', { body: { subject: email } });
}

export interface EmailCode {
  email: string;
  /** The six digits of the mail. */
  code: string;
}

export interface EmailProof {
  /**
   * What `POST /users/register` takes for this email, good for 15 minutes and one registration.
   * Null when the email belongs to an account: it is verified now, and the person signs in.
   */
  registrationTicket: string | null;
}

/**
 * Checks the code. A wrong or used one is the 401 `invalid-verification-code`, an expired one
 * the 401 `verification-code-expired` (neither is a lost session), the fifth wrong one the 429
 * `verification-code-too-many-attempts`.
 */
export async function verifyEmailCode(api: Api, { email, code }: EmailCode): Promise<EmailProof> {
  const answer = dataOf(
    await api.POST('/api/v1/verification-codes/verify', { body: { subject: email, code } }),
  );
  return { registrationTicket: answer.registrationTicket ?? null };
}
