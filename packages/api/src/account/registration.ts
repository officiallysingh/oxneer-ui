/** A person's own registration, without a session: what is still free, and the account itself. */
import type { Api } from '../client';
import { isApiProblem } from '../problem';
import type { Schemas } from '../types';
import { isUserAvailable, type UserAvailabilityQuery } from '../users';
import { written, type Written } from '../versioned';

/**
 * What a person registers with. `registrationTicket` is the proof of the email: the answer of
 * `verifyEmailCode`, or what a sign-in with Google brought. `mobileNo` is left out when there is
 * none: an empty one is refused.
 */
export type Registration = Schemas['UserRegistrationRQ'];

/**
 * Creates the account, with the participant's access. It opens no session: the person signs in
 * with the password they chose.
 *
 * Refused with 400 `registration-ticket-invalid` (wrong, used, older than 15 minutes, or of
 * another email: the email is proven again), 400 `username-reserved`, and 409 `conflict` for a
 * username or a mobile number somebody has, without naming which. A refusal other than the
 * ticket's keeps the ticket.
 */
export async function registerAccount(api: Api, registration: Registration): Promise<Written> {
  return written(await api.POST('/api/v1/users/register', { body: registration }));
}

/** `reserved`: a username nobody may have (`superadmin`, `system`, `me`). */
export type Availability = 'free' | 'taken' | 'reserved';

const USERNAME_RESERVED = 'username-reserved';

/** Whether a username, an email or a mobile number can still be registered. */
export async function availabilityOf(
  api: Api,
  query: UserAvailabilityQuery,
): Promise<Availability> {
  try {
    return (await isUserAvailable(api, query)) ? 'free' : 'taken';
  } catch (refusal) {
    if (isApiProblem(refusal) && refusal.code === USERNAME_RESERVED) return 'reserved';
    throw refusal;
  }
}
