/** The statuses of an auction, and what the screens need to know of each. */
import { labelOf, nameOf, type AuctionStatus, type AuctionStatusName } from '@oxneer/api';

/**
 * The ten statuses, in the order an auction goes through them, the three other endings last:
 *
 *     DRAFT → SCHEDULED → PUBLISHED → LIVE → CLOSED → AWARDED → SETTLED
 *     and CANCELLED (from PUBLISHED or LIVE), FAILED (from LIVE or CLOSED), UNFULFILLED (from AWARDED).
 *
 * There is no COMPLETED status. CLOSED is no ending: it is the wait for the auctioneer's decision.
 */
export const AUCTION_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'LIVE',
  'CLOSED',
  'AWARDED',
  'SETTLED',
  'CANCELLED',
  'FAILED',
  'UNFULFILLED',
] as const satisfies readonly AuctionStatusName[];

/** Nothing changes an auction in one of these any more, so nothing polls it. */
export const FINAL_STATUSES = [
  'SETTLED',
  'CANCELLED',
  'FAILED',
  'UNFULFILLED',
] as const satisfies readonly AuctionStatusName[];

export function isFinalStatus(status: AuctionStatusName): boolean {
  return (FINAL_STATUSES as readonly AuctionStatusName[]).includes(status);
}

export function statusNameOf(status: Pick<AuctionStatus, 'type'>): AuctionStatusName {
  return nameOf(status.type);
}

/** The backend's own word for the status: "Live". */
export function statusLabelOf(status: Pick<AuctionStatus, 'type'>): string {
  return labelOf(status.type);
}

export const CANCEL_CAUSES = [
  'MANUAL',
  'PARTICIPATION_REQUIREMENT_NOT_MET',
  'NOT_STARTED',
] as const;
export type CancelCause = (typeof CANCEL_CAUSES)[number];

export const FAIL_CAUSES = [
  'NO_OFFERS',
  'RESERVE_NOT_MET',
  // Only a second price can lead to it (BF-00-26: the guide's table of statuses leaves it out).
  'NO_SECOND_OFFER',
  'AWARD_REJECTED',
  'CONFIRMATION_LAPSED',
] as const;
export type FailCause = (typeof FAIL_CAUSES)[number];

/** What happens to a CLOSED auction when nobody decides in time. */
export const ON_LAPSE = ['FAIL', 'AWARD'] as const;
export type OnLapse = (typeof ON_LAPSE)[number];

/**
 * What only one status carries, read from `status.details`.
 *
 * Every value can be missing: the backend leaves out what the viewer may not read. A participant
 * reads the `reason` of a cancellation but not its `cause`, the `cause` of a failure but not the
 * `reason` of a rejected award, and nothing of CLOSED; a visitor reads no details at all. A value
 * this version does not know (a new cause) is read as missing.
 */
export type StatusDetails =
  | { status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'LIVE' }
  | { status: 'CLOSED'; confirmationDueAt: string | null; onLapse: OnLapse | null }
  /** `winnerParticipantId` is in the winner's own view only. */
  | { status: 'AWARDED' | 'SETTLED'; winnerParticipantId: string | null }
  | { status: 'CANCELLED'; cause: CancelCause | null; reason: string | null }
  | { status: 'FAILED'; cause: FailCause | null; reason: string | null }
  /** `stepId` is the post-auction step the winner missed. */
  | { status: 'UNFULFILLED'; stepId: string | null };

function oneOf<Name extends string>(
  names: readonly Name[],
  value: string | undefined,
): Name | null {
  return names.find((name) => name === value) ?? null;
}

export function statusDetailsOf(status: AuctionStatus): StatusDetails {
  const name = statusNameOf(status);
  const details = status.details ?? {};

  switch (name) {
    case 'CLOSED':
      return {
        status: name,
        confirmationDueAt: details.confirmationDueAt ?? null,
        onLapse: oneOf(ON_LAPSE, details.onLapse),
      };
    case 'AWARDED':
    case 'SETTLED':
      return { status: name, winnerParticipantId: details.winnerParticipantId ?? null };
    case 'CANCELLED':
      return {
        status: name,
        cause: oneOf(CANCEL_CAUSES, details.cause),
        reason: details.reason ?? null,
      };
    case 'FAILED':
      return {
        status: name,
        cause: oneOf(FAIL_CAUSES, details.cause),
        reason: details.reason ?? null,
      };
    case 'UNFULFILLED':
      return { status: name, stepId: details.stepId ?? null };
    default:
      return { status: name };
  }
}

const CAUSE_IN_WORDS: Record<CancelCause | FailCause, string> = {
  MANUAL: 'Cancelled by the auctioneer',
  PARTICIPATION_REQUIREMENT_NOT_MET: 'Cancelled: too few participants',
  NOT_STARTED: 'Cancelled: it never started',
  NO_OFFERS: 'No offers were made',
  RESERVE_NOT_MET: 'The reserve price was not met',
  NO_SECOND_OFFER: 'There was no second offer to take the price from',
  AWARD_REJECTED: 'The award was rejected',
  CONFIRMATION_LAPSED: 'The award was not confirmed in time',
};

/** Why an auction was cancelled or failed, in words, or null when the viewer is not told. */
export function causeInWords(details: StatusDetails): string | null {
  if (details.status !== 'CANCELLED' && details.status !== 'FAILED') return null;
  return details.cause ? CAUSE_IN_WORDS[details.cause] : null;
}
