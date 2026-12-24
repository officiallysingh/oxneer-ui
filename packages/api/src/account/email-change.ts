/**
 * A person's change of their own email. The new address does not replace the account's email
 * when it is saved: it waits as `pendingEmailId` of the session's user until the person, signed
 * in, enters the code that was mailed to it.
 */
import type { Api } from '../client';
import { updateOwnProfile } from './profile';

/**
 * Saves the address the person wants to change to; a second one replaces the first. The answer
 * never says whether another account has it. No code is mailed by this: ask for one with
 * `sendVerificationCode` for the new address.
 */
export function askForEmailChange(api: Api, newEmail: string): Promise<void> {
  return updateOwnProfile(api, { emailId: newEmail });
}

/** Withdraws a waiting change: the backend reads the account's own email as "keep this one". */
export function withdrawEmailChange(api: Api, currentEmail: string): Promise<void> {
  return updateOwnProfile(api, { emailId: currentEmail });
}

/**
 * Makes the waiting address the account's email, with the code mailed to it. Every session of
 * the person ends with it, this one too; the answer is the platform's sentence for the sign-in
 * page.
 *
 * A wrong or an expired code is a 401 that is not about the session
 * (`invalid-verification-code`, `verification-code-expired`); the fifth wrong one blocks the
 * address for an hour (429). 409 `email-change-not-pending`: nothing waits (any more). 409
 * `email-change-address-taken`: another account has the address; told only after the right
 * code, and the change keeps waiting. Without a session the code is not looked at and stays good.
 */
export async function confirmEmailChange(api: Api, code: string): Promise<string> {
  const { data } = await api.POST('/api/v1/users/me/email/verification', { body: { code } });
  return data?.successes?.[0] ?? '';
}
