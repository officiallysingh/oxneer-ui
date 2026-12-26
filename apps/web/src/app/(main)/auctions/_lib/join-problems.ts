/**
 * Why the backend refused a join, in the page's own words (participant.md, "Joining a public
 * auction"). The five refusals are told apart by their `code`: four are a 409, since the auction
 * or the person's record moved on from what the screen showed, and one is a 403.
 */
import { isApiProblem } from '@oxneer/api';

export interface JoinRefusal {
  text: string;
  /**
   * `news`: nothing went wrong, the person takes part already (a second tab, a double click).
   * `refusal`: the join is not possible.
   */
  kind: 'news' | 'refusal';
}

// Shared change 4 of the track file: these codes are not among the package's named ones yet.
const REFUSALS = new Map<string, JoinRefusal>([
  ['participant-already-exists', { kind: 'news', text: 'You already take part in this auction.' }],
  [
    'auction-entry-closed',
    { kind: 'refusal', text: 'This auction can no longer be entered: its entry has closed.' },
  ],
  [
    'join-auction-not-published',
    {
      kind: 'refusal',
      text: 'This auction can’t be joined now: it has ended, or it is not open yet.',
    },
  ],
  [
    'participation-revoked',
    {
      kind: 'refusal',
      text: 'Your participation in this auction was revoked, so you can’t join it again.',
    },
  ],
  [
    'join-auction-not-public',
    { kind: 'refusal', text: 'This auction is private: you take part in it by invitation.' },
  ],
]);

/** The refusal of a join the page has words for; null for any other problem. */
export function joinRefusalOf(problem: unknown): JoinRefusal | null {
  if (!isApiProblem(problem)) return null;
  return REFUSALS.get(problem.code) ?? null;
}
