/**
 * The words of an auction's direction. In a forward auction the auctioneer sells: participants
 * are bidders who make bids. In a reverse auction the auctioneer buys: participants are suppliers
 * who make asks. A screen about one auction picks its words from here, never "offer" where the
 * direction is known.
 */
import { nameOf, type Auction, type AuctionDirection } from '@oxneer/api';

export interface DirectionWords {
  /** What the auctioneer does, for a tag on a card: "Selling". */
  side: string;
  /** One offer, in a sentence: "bid". */
  offer: string;
  /** Who makes it, in a sentence: "bidder". */
  participant: string;
  /** The label of the price the auction starts at: "Opening bid". */
  openingPrice: string;
  /** The label of the price the next offer of an open auction has to beat: "Standing bid". */
  standingPrice: string;
}

const WORDS: Record<AuctionDirection, DirectionWords> = {
  FORWARD: {
    side: 'Selling',
    offer: 'bid',
    participant: 'bidder',
    openingPrice: 'Opening bid',
    standingPrice: 'Standing bid',
  },
  REVERSE: {
    side: 'Buying',
    offer: 'ask',
    participant: 'supplier',
    openingPrice: 'Opening ask',
    standingPrice: 'Standing ask',
  },
};

export function wordsOfDirection(direction: AuctionDirection): DirectionWords {
  return WORDS[direction];
}

export function wordsOf(auction: Pick<Auction, 'direction'>): DirectionWords {
  return wordsOfDirection(nameOf(auction.direction));
}
