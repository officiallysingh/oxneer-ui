/**
 * What the panel says of an auction that takes no more offers (participant.md, "After the
 * close"): a title, and a sentence where the person is told more. Plain texts, in the place the
 * result screen takes later.
 *
 * The backend tells a participant little, and this says no more than it tells: the reason of a
 * cancellation, the cause of a failure, and to the winner alone that the award is theirs, or
 * which step they missed.
 */
import type { Auction } from '@oxneer/api';

import type { DirectionWords } from '@/components/common/auction/direction-words';
import { statusDetailsOf, type FailCause } from '@/lib/auction/status';

export interface EndedWords {
  title: string;
  /** Nothing where the backend tells this person no more than the status. */
  text: string | null;
  tone: 'neutral' | 'success' | 'destructive';
}

type EndedAuction = Pick<Auction, 'status' | 'result' | 'workflow'>;

/** Why nobody was awarded, with the word of the auction's direction for an offer. */
function failureInWords(cause: FailCause | null, { offer }: DirectionWords): string | null {
  switch (cause) {
    case 'NO_OFFERS':
      return `No ${offer} was made.`;
    case 'RESERVE_NOT_MET':
      return 'The reserve price was not met.';
    case 'NO_SECOND_OFFER':
      return `There was no second ${offer} to take the price from.`;
    case 'AWARD_REJECTED':
      return 'The auctioneer did not confirm the award.';
    case 'CONFIRMATION_LAPSED':
      return 'The award was not confirmed in time.';
    case null:
      return null;
  }
}

/** To someone who took part: whether they won, where the backend says so. */
function outcomeForTheOthers(auction: EndedAuction): string | null {
  return auction.result?.won === false ? 'You did not win it.' : null;
}

const HAS_ENDED = 'This auction has ended';

/**
 * The words for an auction that is closed or has ended. `won` is the backend's own answer to
 * "did I win?" (`result.won`), which the viewer's state has read already.
 */
export function endedInWords(
  auction: EndedAuction,
  won: boolean,
  words: DirectionWords,
): EndedWords {
  const details = statusDetailsOf(auction.status);

  switch (details.status) {
    case 'CLOSED':
      return {
        title: 'The auction has closed',
        text: 'The result is being confirmed.',
        tone: 'neutral',
      };
    case 'CANCELLED':
      return { title: 'This auction was cancelled', text: details.reason, tone: 'neutral' };
    case 'FAILED':
      return {
        title: 'This auction ended without a winner',
        text: failureInWords(details.cause, words),
        tone: 'neutral',
      };
    case 'AWARDED':
      if (!won) return { title: HAS_ENDED, text: outcomeForTheOthers(auction), tone: 'neutral' };
      return {
        title: 'You won this auction',
        text: 'The award is yours. Complete the steps after the auction to settle it.',
        tone: 'success',
      };
    case 'SETTLED':
      if (!won) return { title: HAS_ENDED, text: outcomeForTheOthers(auction), tone: 'neutral' };
      return {
        title: 'You won this auction',
        text: 'Every step after the auction is done: it is settled.',
        tone: 'success',
      };
    case 'UNFULFILLED':
      return unfulfilledInWords(auction, details.stepId);
    default:
      return { title: HAS_ENDED, text: null, tone: 'neutral' };
  }
}

/** The winner alone is told which step they missed; the others, that the award fell through. */
function unfulfilledInWords(auction: EndedAuction, missedStepId: string | null): EndedWords {
  if (!missedStepId) {
    return {
      title: HAS_ENDED,
      text: 'The winner missed a deadline after the auction, so nobody was awarded.',
      tone: 'neutral',
    };
  }

  const missed = (auction.workflow ?? []).find((step) => step.id === missedStepId);
  const step = missed?.name ? `“${missed.name}”` : 'a step after the auction';
  return {
    title: 'The award is no longer yours',
    text: `You missed the deadline of ${step}, and the auction has ended.`,
    tone: 'destructive',
  };
}
