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
