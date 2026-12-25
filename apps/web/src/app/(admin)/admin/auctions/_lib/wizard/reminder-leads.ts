/**
 * The reminder leads of a phase: how long before each step's deadline those who still have the
 * step to do are reminded. Each phase holds its own, with the same rules.
 */
import { secondsOf } from './rule-words';

/** A phase takes at most this many reminder leads. */
export const MOST_REMINDER_LEADS = 5;

// The backend's own sentences, so that a refusal reads the same wherever it is found.
const LEAD_NEEDS_TIME = 'A reminder lead must be longer than 0';
const LEAD_TWICE = 'Each reminder lead is given once';
const TOO_MANY_LEADS = `A phase takes at most ${MOST_REMINDER_LEADS} reminder leads`;

/** What is wrong with the reminder leads as a list, or null. */
export function reminderLeadsProblemOf(leads: readonly string[]): string | null {
  const lengths = leads.map(secondsOf);
  if (lengths.some((length) => length <= 0)) return LEAD_NEEDS_TIME;
  // "PT2H" and "PT120M" are one lead.
  if (new Set(lengths).size !== lengths.length) return LEAD_TWICE;
  if (lengths.length > MOST_REMINDER_LEADS) return TOO_MANY_LEADS;
  return null;
}

const inOrder = (leads: readonly string[]): number[] =>
  leads.map(secondsOf).sort((one, other) => one - other);

/** Whether two lists hold the same leads, in whatever order and however each is written. */
export const areSameLeads = (one: readonly string[], other: readonly string[]): boolean =>
  JSON.stringify(inOrder(one)) === JSON.stringify(inOrder(other));
