/**
 * The one time a card says about an auction: when it closes while it is live, when it starts
 * before that. Which of the two it is comes from the auction's status, never from the clock: the
 * backend opens and closes an auction, and the screen follows.
 */
import type { Auction } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';

export type BrowseTiming =
  /** Live: counted down to the close, which a late offer may move. */
  | { kind: 'CLOSES_IN'; at: string }
  /** Not started, and the start is less than a day away: counted down. */
  | { kind: 'STARTS_IN'; at: string }
  /** Not started, the start further away: a date reads better than "4d 20h". */
  | { kind: 'STARTS_AT'; at: string }
  /** The answer names no time to show. */
  | { kind: 'NONE' };

const DAY = 24 * 60 * 60_000;

type TimedAuction = Pick<Auction, 'status' | 'schedule' | 'closesAt'>;

export function browseTimingOf(auction: TimedAuction, now: number): BrowseTiming {
  if (statusNameOf(auction.status) === 'LIVE') {
    // `closesAt` is the round's close as offers moved it; the scheduled end is where it began.
    const close = auction.closesAt ?? auction.schedule?.endTime;
    return close ? { kind: 'CLOSES_IN', at: close } : { kind: 'NONE' };
  }

  const start = auction.schedule?.startTime;
  if (!start) return { kind: 'NONE' };
  const isWithinADay = Date.parse(start) - now < DAY;
  return { kind: isWithinADay ? 'STARTS_IN' : 'STARTS_AT', at: start };
}

/** The words before the time: "Closes in", "Starts in", "Starts". */
export const TIMING_LABEL: Record<Exclude<BrowseTiming['kind'], 'NONE'>, string> = {
  CLOSES_IN: 'Closes in',
  STARTS_IN: 'Starts in',
  STARTS_AT: 'Starts',
};
