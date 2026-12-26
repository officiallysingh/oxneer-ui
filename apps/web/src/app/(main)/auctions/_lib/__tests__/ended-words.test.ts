import type { Auction, AuctionStatusName } from '@oxneer/api';

import { wordsOfDirection } from '@/components/common/auction/direction-words';

import { endedInWords } from '../ended-words';

const BID = wordsOfDirection('FORWARD');
const ASK = wordsOfDirection('REVERSE');

interface Parts {
  details?: Record<string, string>;
  won?: boolean;
}

function auction(status: AuctionStatusName, { details, won }: Parts = {}) {
  return {
    status: { type: { [status]: status }, changedAt: '2026-12-10T10:00:00+05:30', details },
    result: won === undefined ? undefined : { won },
    workflow: [
      { id: 'step-terms', name: 'Terms and Conditions' },
      { id: 'step-price', name: 'Winning amount' },
      { id: 'step-unnamed', name: '' },
    ],
  } as unknown as Auction;
}

describe('what the panel says of an auction that takes no more offers', () => {
  test('closed: the result is being confirmed, and nothing of the award that waits', () => {
    const closed = auction('CLOSED', { details: { onLapse: 'AWARD' } });

    expect(endedInWords(closed, false, BID)).toEqual({
      title: 'The auction has closed',
      text: 'The result is being confirmed.',
      tone: 'neutral',
    });
  });

  test('cancelled: the reason the auctioneer gave', () => {
    const cancelled = auction('CANCELLED', { details: { reason: 'The lot was withdrawn' } });

    expect(endedInWords(cancelled, false, BID)).toEqual({
      title: 'This auction was cancelled',
      text: 'The lot was withdrawn',
      tone: 'neutral',
    });
  });

  test('cancelled, and no reason told: the title alone', () => {
    expect(endedInWords(auction('CANCELLED'), false, BID).text).toBeNull();
  });

  test.each([
    ['NO_OFFERS', 'No bid was made.'],
    ['RESERVE_NOT_MET', 'The reserve price was not met.'],
    ['NO_SECOND_OFFER', 'There was no second bid to take the price from.'],
    ['AWARD_REJECTED', 'The auctioneer did not confirm the award.'],
    ['CONFIRMATION_LAPSED', 'The award was not confirmed in time.'],
  ])('failed with %s: "%s"', (cause, text) => {
    expect(endedInWords(auction('FAILED', { details: { cause } }), false, BID)).toEqual({
      title: 'This auction ended without a winner',
      text,
      tone: 'neutral',
    });
  });

  test('failed where the auctioneer buys: the word is "ask"', () => {
    const noOffers = auction('FAILED', { details: { cause: 'NO_OFFERS' } });
    const noSecond = auction('FAILED', { details: { cause: 'NO_SECOND_OFFER' } });

    expect(endedInWords(noOffers, false, ASK).text).toBe('No ask was made.');
    expect(endedInWords(noSecond, false, ASK).text).toBe(
      'There was no second ask to take the price from.',
    );
  });

  test('failed with a cause this version does not know, or with none: the title alone', () => {
    const unknown = auction('FAILED', { details: { cause: 'SOMETHING_NEW' } });

    expect(endedInWords(unknown, false, BID).text).toBeNull();
    expect(endedInWords(auction('FAILED'), false, BID).text).toBeNull();
  });

  test('a rejected award’s reason is the auctioneer’s own: it is never shown', () => {
    const rejected = auction('FAILED', {
      details: { cause: 'AWARD_REJECTED', reason: 'The bidder is not creditworthy' },
    });

    expect(JSON.stringify(endedInWords(rejected, false, BID))).not.toContain('creditworthy');
  });

  test('awarded, to the winner: the award is theirs, and the steps after the auction wait', () => {
    expect(endedInWords(auction('AWARDED', { won: true }), true, BID)).toEqual({
      title: 'You won this auction',
      text: 'The award is yours. Complete the steps after the auction to settle it.',
      tone: 'success',
    });
  });

  test('settled, to the winner: every step is done', () => {
    expect(endedInWords(auction('SETTLED', { won: true }), true, BID)).toEqual({
      title: 'You won this auction',
      text: 'Every step after the auction is done: it is settled.',
      tone: 'success',
    });
  });

  test.each(['AWARDED', 'SETTLED'] as const)(
    '%s, to someone who took part and did not win: it has ended, and they did not win it',
    (status) => {
      expect(endedInWords(auction(status, { won: false }), false, BID)).toEqual({
        title: 'This auction has ended',
        text: 'You did not win it.',
        tone: 'neutral',
      });
    },
  );

  test('to someone the backend tells no result, nothing is said of winning', () => {
    expect(endedInWords(auction('AWARDED'), false, BID)).toEqual({
      title: 'This auction has ended',
      text: null,
      tone: 'neutral',
    });
  });

  test('unfulfilled, to the winner who missed a step: which one, and that the award is gone', () => {
    const missed = auction('UNFULFILLED', { details: { stepId: 'step-price' }, won: false });

    expect(endedInWords(missed, false, BID)).toEqual({
      title: 'The award is no longer yours',
      text: 'You missed the deadline of “Winning amount”, and the auction has ended.',
      tone: 'destructive',
    });
  });

  test('unfulfilled, and the missed step is not among the auction’s or has no name', () => {
    const gone = auction('UNFULFILLED', { details: { stepId: 'step-gone' } });
    const unnamed = auction('UNFULFILLED', { details: { stepId: 'step-unnamed' } });

    const text = 'You missed the deadline of a step after the auction, and the auction has ended.';
    expect(endedInWords(gone, false, BID).text).toBe(text);
    expect(endedInWords(unnamed, false, BID).text).toBe(text);
  });

  test('unfulfilled, to everyone else: the award fell through', () => {
    expect(endedInWords(auction('UNFULFILLED', { won: false }), false, BID)).toEqual({
      title: 'This auction has ended',
      text: 'The winner missed a deadline after the auction, so nobody was awarded.',
      tone: 'neutral',
    });
  });

  test.each(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'LIVE'] as const)(
    'an auction that is %s is not one of these: it only "has ended" if it is asked anyway',
    (status) => {
      expect(endedInWords(auction(status), false, BID)).toEqual({
        title: 'This auction has ended',
        text: null,
        tone: 'neutral',
      });
    },
  );
});
