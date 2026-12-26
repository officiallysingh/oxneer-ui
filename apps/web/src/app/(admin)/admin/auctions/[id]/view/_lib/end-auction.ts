/**
 * Ending an auction from its view: cancelling a published or live one with a reason, deleting one
 * that is still set up (auctioneer.md, "Cancelling"; setup.md, "Delete, and what is frozen after
 * publishing"). What the person is told before, and what a refusal of the backend means.
 */
import { isApiProblem, nameOf, type ApiProblem, type Auction } from '@oxneer/api';

import { isRoutedProblem } from '@/lib/problem-routing';

/** The length the backend takes for a reason (`AuctionCancellationRQ`). */
export const REASON_MIN = 5;
export const REASON_MAX = 255;

const UNEXPECTED = 'Something went wrong. Try again.';

/** The reason as it is sent: the backend keeps and emails the space around it too. */
export function reasonOf(typed: string): string {
  return typed.trim();
}

/** What is wrong with the reason typed so far; null when it can be sent. */
export function reasonProblemOf(typed: string): string | null {
  const reason = reasonOf(typed);
  if (reason === '') return 'Give a reason.';
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
    return `A reason has ${REASON_MIN} to ${REASON_MAX} characters.`;
  }
  return null;
}

/** What cancelling means for an auction that already runs; null before the start. */
export function cancelWarningOf(auction: Pick<Auction, 'status' | 'protocol'>): string | null {
  if (nameOf(auction.status.type) !== 'LIVE') return null;

  const isSealed = auction.protocol ? nameOf(auction.protocol.mechanism) === 'SEALED' : false;
  return isSealed
    ? 'This auction is live. The sealed offers made so far are never opened, and nobody wins.'
    : 'This auction is live. The offers made so far stay as a record, and nobody wins.';
}

export interface Refusal<Kind extends string> {
  kind: Kind;
  /** What the person is told. */
  text: string;
}

/**
 * `reason`: the reason is refused, said at its field. `changed`: the auction changed at the same
 * instant; the person decides again. `over`: there is nothing to cancel any more, the dialog has
 * nothing left to ask. `said`: anything else, in the backend's sentence.
 */
export type CancelRefusal = Refusal<'reason' | 'changed' | 'over' | 'said'>;
export type DeleteRefusal = Refusal<'over' | 'said'>;

// Compared as text: the codes of this journey are not among the client's `PROBLEM_CODES` yet.
const CHANGED_AT_THE_SAME_MOMENT = [
  'optimistic-locking-failure-exception',
  'concurrency-failure-exception',
];
/** The cancellation is refused for good: cancelled already, in another status by now, or gone. */
const NOTHING_TO_CANCEL = [
  'auction-already-cancelled',
  'auction-cancel-not-allowed',
  'auction-not-found',
];
/** Published meanwhile (the setup is frozen, and so is deleting), or deleted by someone else. */
const NOTHING_TO_DELETE = ['auction-setup-frozen', 'auction-not-found'];

const CHANGED_TEXT =
  'The auction changed at the same moment: an offer, its close or a participant’s step. It was read again. Check its status, then cancel it again if you still want to.';

function isOneOf(problem: ApiProblem, codes: readonly string[]): boolean {
  return codes.includes(problem.code);
}

/** No access any more, signed out: the app says these itself, whatever screen they come from. */
function isSaidByTheApp(problem: ApiProblem): boolean {
  return isRoutedProblem(problem);
}

function refusedReasonOf(problem: ApiProblem): string | null {
  const violation = problem.violations.find((one) => one.field === 'reason');
  return violation?.message ?? null;
}

/** What a failed cancellation means. Null for what the app says itself (no access, signed out). */
export function cancelRefusalOf(error: unknown): CancelRefusal | null {
  if (!isApiProblem(error)) return { kind: 'said', text: UNEXPECTED };
  // Before the app's own routes: this call handles a change at the same moment itself.
  if (isOneOf(error, CHANGED_AT_THE_SAME_MOMENT)) return { kind: 'changed', text: CHANGED_TEXT };
  if (isSaidByTheApp(error)) return null;

  const refusedReason = refusedReasonOf(error);
  if (refusedReason) return { kind: 'reason', text: refusedReason };
  if (isOneOf(error, NOTHING_TO_CANCEL)) return { kind: 'over', text: error.detail };
  return { kind: 'said', text: error.detail };
}

/** What a failed deletion means. Null for what the app says itself. */
export function deleteRefusalOf(error: unknown): DeleteRefusal | null {
  if (!isApiProblem(error)) return { kind: 'said', text: UNEXPECTED };
  if (isSaidByTheApp(error)) return null;
  if (isOneOf(error, NOTHING_TO_DELETE)) return { kind: 'over', text: error.detail };
  return { kind: 'said', text: error.detail };
}
