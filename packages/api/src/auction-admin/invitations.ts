/**
 * Inviting people to an auction (auctioneer.md, "Invite"). A private auction's invitation carries
 * a six-digit code to accept with; a public auction's is a notice, and whoever gets it joins like
 * anyone else. Both go out only while the auction can still be entered.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/**
 * Whom to invite. `loginName` is the username of a user picked from the search, or the email
 * typed for someone the search did not find: an email is never looked up to replace it, since
 * the backend invites the user who has it, or whoever registers with it later. `mobileNo` (ten
 * digits) is kept only for someone without an account. `forceReInvite` sends an invitation again
 * that was sent less than five minutes ago.
 */
export type InvitationRequest = Omit<Schemas['InvitationRQ'], 'forceReInvite'> & {
  /** Left out, the invitation is not forced. */
  forceReInvite?: boolean;
};

/** A user as the search for whom to invite answers them. A deleted user is in no search. */
export type UserToInvite = Schemas['UserSummary'];

/** The search takes 1 to 5 phrases, each of at most 100 characters. */
export const MAX_INVITEE_PHRASES = 5;
export const MAX_INVITEE_PHRASE_LENGTH = 100;

/**
 * The users whose username, email, mobile number or name holds every phrase. At least one phrase
 * is required (400 without). Someone who is not found may still be invited by their email.
 */
export async function findUsersToInvite(api: Api, phrases: string[]): Promise<UserToInvite[]> {
  const answer = await api.GET('/api/v1/users/summaries', { params: { query: { phrases } } });
  return dataOf(answer);
}

/**
 * Invites a person, or sends their invitation again (a new code and a new expiry for a private
 * auction). Answers the id of the participant record the invitation belongs to.
 *
 * Refused by `code`: 429 `too-early-to-reinvite` (sent less than five minutes ago: offer to send
 * anyway with `forceReInvite`), 404 `user-not-found` (no user of that username), 409
 * `invite-too-late`, `auction-entry-closed` and `invite-auction-not-published` (invitations no
 * longer or not yet go out), `invitation-already-accepted`, `invitation-not-applicable` (joined
 * on their own) and `participation-revoked` (final).
 */
export async function inviteParticipant(
  api: Api,
  auctionId: string,
  invitation: InvitationRequest,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/invitations', {
    params: { path: { id: auctionId } },
    body: { forceReInvite: false, ...invitation },
  });
  return written(answer);
}
