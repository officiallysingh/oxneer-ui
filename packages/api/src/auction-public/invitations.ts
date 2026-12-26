/**
 * The answer of someone invited to a private auction: accepting, which makes them a participant,
 * and declining. The auctioneer's side of an invitation (sending, cancelling) is in
 * `auction-admin`.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';

/** What a decline says: whose invitation it is, the code that proves it, and why. */
export type InvitationDecline = Schemas['InvitationDeclineRQ'];

/** A reason for declining has this many characters at least, and at most. */
export const DECLINE_COMMENTS_MIN = 5;
export const DECLINE_COMMENTS_MAX = 255;

/**
 * The caller accepts their invitation to a private auction with the 6-digit code of the
 * invitation email. From then on they take part: the steps opened by the invitation can be
 * worked on.
 *
 * Refused by `code`: 400 `invitation-code-wrong` (also the code of an invitation that was sent
 * again since), 404 `participant-not-found` (this account's email was not invited), and each
 * 409: `invitation-already-accepted`, `invitation-expired`, `invitation-already-cancelled`,
 * `participation-revoked`, `invalid-invitation-status-to-accept` (declined before),
 * `auction-entry-closed`, `invalid-auction-status-to-accept-invitation`,
 * `invitation-not-applicable` and `public-invitation-not-acceptable` (a public auction is
 * joined, not accepted).
 */
export async function acceptInvitation(api: Api, auctionId: string, code: string): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/invitations/accept', {
    params: { path: { id: auctionId } },
    body: { code },
  });
}

/**
 * Declines an invitation, from the decline link of the invitation email. Nobody needs to be
 * signed in: the email address and the code of the link say whose invitation it is.
 *
 * Refused by `code`: 400 `invitation-code-wrong` (a wrong code, another address, an invitation
 * that was cancelled or sent again: one answer for all, which tells nobody whether there was an
 * invitation), 400 with a violation for a reason shorter than 5 or longer than 255 characters,
 * and 409 `invitation-already-declined` and `invalid-invitation-status-to-decline` (accepted
 * meanwhile).
 */
export async function declineInvitation(
  api: Api,
  auctionId: string,
  decline: InvitationDecline,
): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/invitations/decline', {
    params: { path: { id: auctionId } },
    body: decline,
  });
}
