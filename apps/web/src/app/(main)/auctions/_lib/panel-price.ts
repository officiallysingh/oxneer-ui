/**
 * The price the auction page's panel shows. Before the start it is the price the auction opens
 * at. While offers are taken it is the round's: the standing price of an open auction, the price
 * of a clock, and nothing at all of a sealed auction, whose offers nobody sees until the close.
 * The unit holds the opening price only; the backend sends the price now with the round.
 */
import { nameOf, type Auction } from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';

export type PanelPrice =
  /** What the first offer is measured from. Nothing where the auction names no price. */
  | { kind: 'OPENING'; amount: number | null }
  /** The price the next offer of an open auction has to beat. */
  | { kind: 'STANDING'; amount: number }
  /** The price a clock stands at, and what it moves to next and when, while it still moves. */
  | { kind: 'CLOCK'; amount: number; nextPrice: number | null; nextChangeAt: string | null }
  /** Sealed offers are taken: there is no price to show until they are opened. */
  | { kind: 'SEALED' };

type PricedAuction = Pick<Auction, 'status' | 'round' | 'unit'>;

export function panelPriceOf(auction: PricedAuction): PanelPrice {
  const opening: PanelPrice = { kind: 'OPENING', amount: auction.unit?.openingPrice ?? null };

  const round = auction.round;
  const takesOffers =
    statusNameOf(auction.status) === 'LIVE' && round?.status && nameOf(round.status) === 'ACTIVE';
  if (!round || !takesOffers) return opening;
  if (round.type === 'SEALED_ROUND') return { kind: 'SEALED' };

  // One field for every mechanism: a clock's own `price` repeats it.
  const priceNow = round.standingPrice;
  if (typeof priceNow !== 'number') return opening;
  if (!round.clock) return { kind: 'STANDING', amount: priceNow };

  return {
    kind: 'CLOCK',
    amount: priceNow,
    nextPrice: round.clock.nextPrice ?? null,
    nextChangeAt: round.clock.nextChangeAt ?? null,
  };
}
