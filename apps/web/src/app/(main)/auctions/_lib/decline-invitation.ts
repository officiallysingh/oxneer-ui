/**
 * Declining an invitation (participant.md, "Declining an invitation"): the reason the person
 * gives, and what the backend says to a decline, in the page's own words.
 */
import { DECLINE_COMMENTS_MAX, DECLINE_COMMENTS_MIN, isApiProblem } from '@oxneer/api';

const REASON_LENGTH = `A reason has ${DECLINE_COMMENTS_MIN} to ${DECLINE_COMMENTS_MAX} characters.`;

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

// Shared change 4 of the track file: these codes are not among the package's named ones yet.
const REFUSALS = new Map<string, DeclineRefusal>([
  [
    'invitation-already-declined',
    { kind: 'declined-before', text: 'This invitation was declined already.' },
  ],
  [
    // One answer for a wrong code, another address and a cancelled invitation, on purpose: the
    // call tells nobody whether there was an invitation.
    'invitation-code-wrong',
    {
      kind: 'refusal',
      text: 'This invitation could not be declined: it was cancelled or sent again since, or the link is not complete. Use the latest invitation email.',
    },
  ],
  [
    'invalid-invitation-status-to-decline',
    {
      kind: 'refusal',
      text: 'This invitation can no longer be declined: it was accepted, or it has ended.',
    },
  ],
  ['method-argument-not-valid-exception', { kind: 'refusal', text: REASON_LENGTH }],
]);

/** The refusal of a decline the page has words for; null for any other problem. */
export function declineRefusalOf(problem: unknown): DeclineRefusal | null {
  if (!isApiProblem(problem)) return null;
  return REFUSALS.get(problem.code) ?? null;
}
