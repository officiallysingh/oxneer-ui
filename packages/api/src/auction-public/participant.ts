/**
 * The caller's own part in an auction: their participant record, and joining a public auction.
 * Both need the permission to take part (`platform.auction.participant`); an account without it
 * is refused with `authorization-denied-exception`.
 */
import type { Api } from '../client';
import { isApiProblem } from '../problem';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';
import type { NameOf } from '../wire';

/**
 * The caller's own record in an auction: how they came in (`invitation`), and their progress on
 * each step opened for them (`stepProgress`). Someone who was only invited or told about the
 * auction has a record too, so the record alone does not say that they take part:
 * `invitation.status` does (`OwnInvitationStatus`: `NA` and `ACCEPTED` take part, `INVITED` and
 * `ANNOUNCED` wait for the person's answer, the other four are over).
 */
export type OwnParticipant = Schemas['ParticipantVM'];
/**
 * The caller's progress on one step, matched to the step by `stepId`. Named as the caller's own:
 * the auctioneer's side reads the same shape for every participant and names it for itself.
 */
export type OwnStepProgress = Schemas['StepProgress'];
/** `PENDING`, `SUBMITTED` (waits for the auctioneer), `REJECTED`, `SKIPPED` or `COMPLETED`. */
export type OwnStepState = NameOf<OwnStepProgress['state']>;

/** The backend's answer while the caller's account has no record in the auction. */
const NO_RECORD = 'participant-not-found';

function ownRecordOf(auctionId: string) {
  return { params: { path: { id: auctionId } } };
}

/**
 * The caller's own record in the auction, or null while they have none: they were not invited
 * and have not joined. A revoked participation still reads, with the reason in
 * `invitation.comments`, also where the auction's own view no longer names the invitation.
 */
export async function getOwnParticipant(
  api: Api,
  auctionId: string,
): Promise<OwnParticipant | null> {
  try {
    return dataOf(await api.GET('/api/v1/auctions/{id}/participants/me', ownRecordOf(auctionId)));
  } catch (problem) {
    if (isApiProblem(problem) && problem.code === NO_RECORD) return null;
    throw problem;
  }
}

/**
 * The caller joins a public auction, while it can be entered. The steps before the auction open
 * for them at once. Answers the id of their new record. Refused with `participant-already-exists`,
 * `auction-entry-closed`, `join-auction-not-published`, `participation-revoked` (all 409) and
 * `join-auction-not-public` (403).
 */
export async function joinAuction(api: Api, auctionId: string): Promise<string | null> {
  const answer = dataOf(
    await api.POST('/api/v1/auctions/{id}/participants/me', ownRecordOf(auctionId)),
  );
  return answer.id ?? null;
}
