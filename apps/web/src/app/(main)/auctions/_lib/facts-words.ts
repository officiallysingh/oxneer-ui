/**
 * The sentences of "How this auction works" that this page writes itself. Which way the price
 * moves and who wins depends on the mechanism: prices rise in an open forward auction, fall on
 * the clock of a forward first-acceptance one, and do not move at all in a sealed one. So only
 * an open auction is told in this page's own words; for every other the backend's sentences of
 * the mechanism and its format say it.
 */
import { labelOf, nameOf, type Auction, type AuctionDirection } from '@oxneer/api';

const OPEN_IN_WORDS: Record<AuctionDirection, string> = {
  FORWARD: 'The auctioneer sells: prices go up, and the highest bid wins',
  REVERSE: 'The auctioneer buys: prices go down, and the lowest ask wins',
};

const SIDE_IN_WORDS: Record<AuctionDirection, string> = {
  FORWARD: 'The auctioneer sells, and participants bid to buy',
  REVERSE: 'The auctioneer buys, and participants ask to supply',
};

export function directionInWords(auction: Pick<Auction, 'direction' | 'protocol'>): string {
  const direction = nameOf(auction.direction);
  const mechanism = auction.protocol?.mechanism;
  const isOpen = mechanism !== undefined && mechanism !== null && nameOf(mechanism) === 'OPEN';
  return isOpen ? OPEN_IN_WORDS[direction] : SIDE_IN_WORDS[direction];
}

/** The mechanism, and for a clock its format, in the backend's own sentences. */
export function offersInWords(protocol: Auction['protocol']): string | null {
  if (!protocol?.mechanism) return null;
  const mechanism = labelOf(protocol.mechanism);
  const format = 'format' in protocol && protocol.format ? labelOf(protocol.format) : null;
  return format ? `${mechanism}. ${format}` : mechanism;
}
