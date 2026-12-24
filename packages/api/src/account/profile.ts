/** A signed-in person's own details. */
import type { Api } from '../client';
import type { Schemas } from '../types';

/**
 * What a person changes of themselves: only what is sent changes, and nothing sent is the 400
 * `empty-update-request`.
 *
 * - `profilePicture`: the image itself, Base64 or a data URL (JPEG, PNG or WebP, at most 100 KB);
 *   `""` takes the picture away.
 * - `mobileNo`: a number replaces the saved one. None can be taken away: `""` is refused and
 *   `null` is "not sent" (BF-10-09).
 * - `emailId`: does not become the account's email yet; it waits as `pendingEmailId` until its
 *   code is entered.
 */
export type OwnProfileChange = Schemas['UserProfileUpdationRQ'];

/**
 * Saves the change. The session stays. A mobile number another account has is the 409
 * `conflict`, without a field; a value that breaks a rule is a 400 with its field.
 */
export async function updateOwnProfile(api: Api, change: OwnProfileChange): Promise<void> {
  await api.PATCH('/api/v1/users/me', { body: change });
}
