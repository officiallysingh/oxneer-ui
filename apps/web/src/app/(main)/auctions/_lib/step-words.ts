/** The sentences of the steps checklist that are more than a label. */
import { nameOf, type Auction, type NameOf } from '@oxneer/api';

import type { StepsLeft } from './step-checklist';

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
export function stepsLeftInWords({ left, waiting }: StepsLeft, offer: string): StepsLeftWords {
  if (left === 0) return { text: `You’re ready to ${offer}.`, tone: 'success' };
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
