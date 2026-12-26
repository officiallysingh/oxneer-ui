/** The sentences of the steps checklist that are more than a label. */
import { nameOf, type Auction, type NameOf } from '@oxneer/api';

import type { ChecklistStep, StepClosedWhy, StepsLeft } from './step-checklist';

export interface StepsLeftWords {
  text: string;
  tone: 'success' | 'info' | 'neutral';
}

const steps = (count: number) => (count === 1 ? '1 step' : `${count} steps`);

/**
 * How far the person is from their first offer, in a sentence. A step they sent and the
 * auctioneer has still to confirm is said apart: there is nothing for them to do about it.
 * `offer` is the auction's word for an offer: "bid" or "ask".
 */
export function stepsLeftInWords(
  { left, waiting, missed }: StepsLeft,
  offer: string,
): StepsLeftWords {
  if (left === 0) return { text: `You’re ready to ${offer}.`, tone: 'success' };
  if (missed > 0) {
    // Whatever else is left, it lets nobody in without the step that can no longer be done.
    const [deadline, it] =
      missed === 1 ? ['its deadline has', 'it'] : ['their deadlines have', 'them'];
    return {
      text: `${steps(missed)} can no longer be done: ${deadline} passed. Without ${it} you cannot ${offer}. Contact the auctioneer if you still want to take part.`,
      tone: 'neutral',
    };
  }
  if (waiting === left) {
    return {
      text: `Waiting for the auctioneer to confirm ${steps(waiting)}. You can ${offer} once they have.`,
      tone: 'info',
    };
  }

  const toDo = `${steps(left - waiting)} left before you can ${offer}.`;
  if (waiting === 0) return { text: toDo, tone: 'neutral' };
  const waits = waiting === 1 ? '1 more waits' : `${waiting} more wait`;
  return { text: `${toDo} ${waits} for the auctioneer.`, tone: 'neutral' };
}

type MissedDeadlineAction = NameOf<NonNullable<Auction['settings']['missedDeadlineAction']>>;

const AFTER_A_MISSED_DEADLINE: Record<MissedDeadlineAction, string> = {
  END_AUCTION: 'If the winner misses a deadline, the auction ends and nobody is awarded.',
  AWAIT_DECISION:
    'If the winner misses a deadline, the auctioneer decides: they complete the step for the winner or end the auction.',
};

/** What a missed deadline after the auction does, which a person reads before they make an offer. */
export function missedDeadlineInWords(auction: Pick<Auction, 'settings'>): string | null {
  const action = auction.settings.missedDeadlineAction;
  return action ? AFTER_A_MISSED_DEADLINE[nameOf(action)] : null;
}

/**
 * What opening a step is called, by what can be done in it: a step to do is completed, a rejected
 * one sent again, one that was sent is changed, and any other can only be looked at.
 */
export function openInWords({ work, state }: Pick<ChecklistStep, 'work' | 'state'>): string {
  if (work.how === 'CHANGE') return 'Change';
  if (work.how === 'NONE') return 'View';
  return state === 'REJECTED' ? 'Send again' : 'Complete';
}

const CLOSED_IN_WORDS: Partial<Record<StepClosedWhy, string>> = {
  NOT_TAKING_PART: 'You can do this step once you take part in the auction.',
  NOT_OPENED: 'This step is for the winner of the auction.',
  PHASE_OVER: 'The time for this step is over.',
};

/**
 * Why nothing can be done in an open step, where the checklist's row leaves it unsaid because the
 * list says it once for all. A deadline, a missed step and a payment that waits have sentences of
 * their own, with a time or with names in them.
 */
export function closedInWords(why: StepClosedWhy): string | null {
  return CLOSED_IN_WORDS[why] ?? null;
}

/** What the button that sends a step says, and what it says while the step is on its way. */
export function sendInWords({
  work,
  state,
  kind,
}: Pick<ChecklistStep, 'work' | 'state' | 'kind'>): {
  send: string;
  sending: string;
} {
  if (work.how === 'CHANGE') return { send: 'Save changes', sending: 'Saving…' };
  if (state === 'REJECTED') return { send: 'Send again', sending: 'Sending…' };
  // The bank details step has nothing typed to send: the person says which account it is.
  if (kind === 'BANK_DETAIL_FORM_STEP') return { send: 'Use this account', sending: 'Sending…' };
  return { send: 'Send', sending: 'Sending…' };
}
