/**
 * The schedule of an auction (setup.md, "Screen 3: Schedule and closing"): when it starts and
 * how it ends, after a set time or at a set time. It is set once, which makes a draft
 * `SCHEDULED`, and changed afterwards with `reschedule`. An open auction's first schedule may
 * carry a soft close, which is a policy of its own from then on (`policies.ts`).
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';

/** The schedule as the auction reads it back. It carries no duration: the end is worked out. */
export type AuctionSchedule = Schemas['Schedule'];

/** The schedule as it is set. Every time carries its offset; one without is refused as malformed. */
export type ScheduleInput = Schemas['AuctionScheduleRQ'];
export type ScheduleEndModeName = ScheduleInput['endMode'];

/** A soft close: an offer near the end moves the end. Open auctions only. */
export type SoftCloseInput = Schemas['SoftCloseRQ'];
export type SoftCloseReferenceName = SoftCloseInput['reference'];

/**
 * The soft close as a policy of its own: what it is from the first save on, added, changed and
 * deleted through the policy calls (`policies.ts`). Here `limit` may be left out or 0 for none.
 */
export type SoftClosePolicyInput = Schemas['SoftClosePolicyInput'];

/** What a reschedule changes: only what is sent. A changed end mode needs its own field too. */
export type RescheduleInput = Schemas['AuctionRescheduleRQ'];

/**
 * Sets the schedule of an auction that has none. `ifMatch` is the auction's version. An auction
 * that is scheduled already is refused (`auction-already-scheduled`).
 */
export async function setSchedule(
  api: Api,
  auctionId: string,
  schedule: ScheduleInput,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: schedule,
  });
  return written(answer);
}

/**
 * Changes the schedule of a scheduled auction. An end after a set time moves with the start, an
 * end at a set time stays. The soft close is not changed here: a body with nothing else in it is
 * refused as empty (`empty-update-request`).
 */
export async function reschedule(
  api: Api,
  auctionId: string,
  change: RescheduleInput,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: change,
  });
  return written(answer);
}
