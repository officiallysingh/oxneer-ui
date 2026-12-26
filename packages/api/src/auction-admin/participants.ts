/**
 * The participants of an auction, as the people who run it read them: who was invited or joined,
 * where each one's invitation stands, and how far each is with every step.
 */
import type { Api } from '../client';
import type { Schemas, operations } from '../types';
import { dataOf } from '../versioned';
import type { NameOf, Page } from '../wire';

/**
 * One participant. A value a participant does not have is `null`, not left out: `username` of an
 * invitee without an account, `emailId` and `mobileNo` of a user the caller may not see.
 */
export type Participant = Schemas['ParticipantVM'];
/** How the participant came in: the invitation and its answer, or `NA` for who joined on their own. */
export type ParticipantInvitation = Schemas['Invitation'];
export type InvitationStatusName = NameOf<ParticipantInvitation['status']>;
/** The participant's progress on one step that was opened for them. */
export type ParticipantStepProgress = Schemas['StepProgress'];
export type StepStateName = NameOf<ParticipantStepProgress['state']>;

/** The eight invitation statuses, in the order an invitation goes through them. */
export const INVITATION_STATUSES = [
  'NA',
  'ANNOUNCED',
  'INVITED',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'CANCELLED',
  'REVOKED',
] as const satisfies readonly InvitationStatusName[];

/** The five states of a step for one participant. `SUBMITTED` waits for the auctioneer. */
export const STEP_STATES = [
  'PENDING',
  'SUBMITTED',
  'REJECTED',
  'SKIPPED',
  'COMPLETED',
] as const satisfies readonly StepStateName[];

/** The list's filters, page and sort, as query parameters. */
export type ParticipantQuery = NonNullable<
  operations['get-all-participants']['parameters']['query']
>;

/**
 * The only properties the list sorts by; any other is a 400 `invalid-sort-property`. `loginName`
 * is the username, or the email of someone without an account: no two participants share it.
 */
export const PARTICIPANT_SORT_PROPERTIES = ['name', 'loginName'] as const;
export type ParticipantSortProperty = (typeof PARTICIPANT_SORT_PROPERTIES)[number];

/**
 * A page of the auction's participants. `stepState` with `stepId` asks for that state on that
 * step, without it on any step: `stepState: ['SUBMITTED']` is the queue of what waits for the
 * auctioneer. An unknown auction answers an empty page, not a 404.
 */
export async function listParticipants(
  api: Api,
  auctionId: string,
  query: ParticipantQuery = {},
): Promise<Page<Participant>> {
  const answer = await api.GET('/api/v1/auctions/{id}/participants', {
    params: { path: { id: auctionId }, query },
  });
  return dataOf(answer);
}

/**
 * One participant, as the list answers them. 404 `participant-not-found` for an id the auction
 * does not have.
 */
export async function getParticipant(
  api: Api,
  auctionId: string,
  participantId: string,
): Promise<Participant> {
  const answer = await api.GET('/api/v1/auctions/{id}/participants/{participantId}', {
    params: { path: { id: auctionId, participantId } },
  });
  return dataOf(answer);
}

/**
 * Takes back an invitation to a private auction that the invitee has not answered. The record
 * stays in the list as cancelled, the code in their email opens nothing any more, and they are
 * not told. Inviting them again sends a new code at once.
 *
 * Refused by `code`, each 409: `invitation-already-accepted`, `invitation-already-declined`,
 * `invitation-expired` and `invitation-already-cancelled` (it was answered or ended meanwhile),
 * `participation-revoked`, `invitation-not-applicable` (joined a public auction on their own),
 * `public-invitation-not-cancellable` (a notice), `auction-entry-closed` and
 * `invitation-cancel-auction-not-published` (the auction can no longer be entered).
 */
export async function cancelInvitation(
  api: Api,
  auctionId: string,
  participantId: string,
): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/invitation/cancel', {
    params: { path: { id: auctionId, participantId } },
  });
}

/**
 * Takes someone who takes part out of a published auction, for good: they are emailed the reason
 * (5 to 255 characters) and can't join, accept or be invited again. What they paid becomes due
 * for refund by each amount's own terms.
 *
 * Refused by `code`: 400 with a violation at `comments`, 409 `participation-revoke-not-taking-part`
 * (an unanswered invitation is cancelled instead), `participation-revoked` (revoked before) and
 * `participation-revoke-auction-not-published` (only up to the start).
 */
export async function revokeParticipation(
  api: Api,
  auctionId: string,
  participantId: string,
  reason: string,
): Promise<void> {
  await api.POST('/api/v1/auctions/{id}/participants/{participantId}/revoke', {
    params: { path: { id: auctionId, participantId } },
    body: { comments: reason },
  });
}

/**
 * Deletes a participant's record from a published auction, with their form answers and the
 * files of their steps. The person can then join or be invited again.
 *
 * Refused by `code`, each 409: `participant-delete-payment-made` (who paid or reported a payment
 * stays on the auction's record) and `participant-delete-auction-not-published`.
 */
export async function removeParticipant(
  api: Api,
  auctionId: string,
  participantId: string,
): Promise<void> {
  await api.DELETE('/api/v1/auctions/{id}/participants/{participantId}', {
    params: { path: { id: auctionId, participantId } },
  });
}
