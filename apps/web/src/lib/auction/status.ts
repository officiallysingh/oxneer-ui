/** The statuses of an auction, and what the screens need to know of each. */
import type { AuctionStatusName } from '@oxneer/api';

/** Nothing changes an auction in one of these any more, so nothing polls it. */
export const FINAL_STATUSES = [
  'SETTLED',
  'CANCELLED',
  'FAILED',
  'UNFULFILLED',
] as const satisfies readonly AuctionStatusName[];

export function isFinalStatus(status: AuctionStatusName): boolean {
  return (FINAL_STATUSES as readonly AuctionStatusName[]).includes(status);
}
