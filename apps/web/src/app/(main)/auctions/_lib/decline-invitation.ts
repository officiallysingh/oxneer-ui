/**
 * Declining an invitation (participant.md, "Declining an invitation"): the reason the person
 * gives, and what the backend says to a decline, in the page's own words.
 */
import {
  DECLINE_COMMENTS_MAX,
  DECLINE_COMMENTS_MIN,
  isApiProblem,
  type ApiProblem,
} from '@oxneer/api';

const REASON_LENGTH = `Write a reason of ${DECLINE_COMMENTS_MIN} to ${DECLINE_COMMENTS_MAX} characters.`;

/** What is wrong with the reason as typed, or null when it can be sent. Spaces around it don't count. */
export function declineReasonProblemOf(reason: string): string | null {
  const length = reason.trim().length;
  if (length === 0) return 'Say why you decline.';
  if (length < DECLINE_COMMENTS_MIN) return `Write at least ${DECLINE_COMMENTS_MIN} characters.`;
  if (length > DECLINE_COMMENTS_MAX) return `Write at most ${DECLINE_COMMENTS_MAX} characters.`;
  return null;
}

export interface DeclineRefusal {
  /**
   * `declined-before`: nothing went wrong, the invitation is declined already.
   * `refusal`: the invitation can't be declined.
   */
  kind: 'declined-before' | 'refusal';
  text: string;
}

/**
 * Where the person declines: on the page the decline link of the email lands on, or on the
 * auction page, where the code comes from their own record and no link was used.
 */
export type DeclinePlace = 'LINK' | 'AUCTION_PAGE';

const refusal = (text: string): DeclineRefusal => ({ kind: 'refusal', text });

/**
 * A code the backend does not take. It answers the same for a wrong code, another address and a
 * cancelled invitation, on purpose: the call tells nobody whether there was an invitation. On
 * the auction page the code was the record's own, so the invitation was sent again since; the
 * record is read again after the refusal and has the new code.
 */
const CODE_NOT_TAKEN: Record<DeclinePlace, DeclineRefusal> = {
  LINK: refusal(
    'This invitation could not be declined: it was cancelled or sent again since, or the link is not complete. Use the latest invitation email.',
  ),
  AUCTION_PAGE: refusal('This invitation was sent again a moment ago. Decline once more.'),
};

/**
 * What the backend found wrong with what was sent. The form refuses a reason of a wrong length
 * itself, so anything else is about the address or the code, which come from the link.
 */
function invalidInWords(problem: ApiProblem): DeclineRefusal {
  const isAboutTheReason = problem.violations.some((violation) => violation.field === 'comments');
  return refusal(
    isAboutTheReason
      ? REASON_LENGTH
      : 'This link is not complete. Open it again from the invitation email.',
  );
}

/** The refusal of a decline the page has words for; null for any other problem. */
export function declineRefusalOf(problem: unknown, place: DeclinePlace): DeclineRefusal | null {
  if (!isApiProblem(problem)) return null;
  // Shared change 18 of the track file: these codes are not among the package's named ones yet.
  switch (problem.code as string) {
    case 'invitation-already-declined':
      return { kind: 'declined-before', text: 'This invitation was declined already.' };
    case 'invitation-code-wrong':
      return CODE_NOT_TAKEN[place];
    case 'invalid-invitation-status-to-decline':
      return refusal(
        'This invitation can no longer be declined: it was accepted, or it has ended.',
      );
    case 'method-argument-not-valid-exception':
      return invalidInWords(problem);
    default:
      return null;
  }
}
