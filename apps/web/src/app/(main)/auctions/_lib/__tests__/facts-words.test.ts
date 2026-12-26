import type { Auction } from '@oxneer/api';

import { directionInWords, offersInWords } from '../facts-words';

const CLOCK_LABEL = 'A clock moves the price; participants accept it or stay in';
const DUTCH_LABEL = 'The price moves in the participants’ favour; the first to accept it wins';

function auctionOf(direction: 'FORWARD' | 'REVERSE', protocol: unknown): Auction {
  return { direction: { [direction]: direction }, protocol } as unknown as Auction;
}

const OPEN = { mechanism: { OPEN: 'Open offers, each beating the standing price' } };
const SEALED = { mechanism: { SEALED: 'Sealed offers, opened at the close' } };
const DUTCH = { mechanism: { CLOCKED: CLOCK_LABEL }, format: { FIRST_ACCEPTANCE: DUTCH_LABEL } };

describe('the direction of an auction, in a sentence', () => {
  test('an open auction says which way its prices go and who wins', () => {
    expect(directionInWords(auctionOf('FORWARD', OPEN))).toBe(
      'The auctioneer sells: prices go up, and the highest bid wins',
    );
    expect(directionInWords(auctionOf('REVERSE', OPEN))).toBe(
      'The auctioneer buys: prices go down, and the lowest ask wins',
    );
  });

  // In a forward Dutch auction the price falls; in a sealed one no price moves at all.
  test.each([
    ['a clock', DUTCH],
    ['sealed offers', SEALED],
    ['no protocol', null],
  ])(
    'with %s it says only who sells or buys: how prices move is the mechanism’s to say',
    (_, protocol) => {
      expect(directionInWords(auctionOf('FORWARD', protocol))).toBe(
        'The auctioneer sells, and participants bid to buy',
      );
      expect(directionInWords(auctionOf('REVERSE', protocol))).toBe(
        'The auctioneer buys, and participants ask to supply',
      );
    },
  );
});

describe('how offers are made, in the backend’s sentences', () => {
  test('a mechanism alone', () => {
    expect(offersInWords(OPEN as Auction['protocol'])).toBe(
      'Open offers, each beating the standing price',
    );
  });

  test('a clock with its format: the format says which way the price moves and who wins', () => {
    expect(offersInWords(DUTCH as Auction['protocol'])).toBe(`${CLOCK_LABEL}. ${DUTCH_LABEL}`);
  });

  test('nothing without a protocol', () => {
    expect(offersInWords(null)).toBeNull();
    expect(offersInWords(undefined)).toBeNull();
  });
});
