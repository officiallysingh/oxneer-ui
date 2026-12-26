import type { Auction } from '@oxneer/api';

import { missedDeadlineInWords, stepsLeftInWords } from '../step-words';

describe('how far a person is from their first offer', () => {
  test('nothing left: ready, in the auction’s word for an offer', () => {
    expect(stepsLeftInWords({ left: 0, waiting: 0 }, 'bid')).toEqual({
      text: 'You’re ready to bid.',
      tone: 'success',
    });
    expect(stepsLeftInWords({ left: 0, waiting: 0 }, 'ask').text).toBe('You’re ready to ask.');
  });

  test('steps left to do, one or several', () => {
    expect(stepsLeftInWords({ left: 1, waiting: 0 }, 'bid')).toEqual({
      text: '1 step left before you can bid.',
      tone: 'neutral',
    });
    expect(stepsLeftInWords({ left: 3, waiting: 0 }, 'ask').text).toBe(
      '3 steps left before you can ask.',
    );
  });

  test('everything left waits for the auctioneer: nothing for the person to do', () => {
    expect(stepsLeftInWords({ left: 1, waiting: 1 }, 'bid')).toEqual({
      text: 'Waiting for the auctioneer to confirm 1 step. You can bid once they have.',
      tone: 'info',
    });
    expect(stepsLeftInWords({ left: 2, waiting: 2 }, 'bid').text).toContain('confirm 2 steps');
  });

  test('some to do and some waiting: both are said, the waiting ones not counted as to do', () => {
    expect(stepsLeftInWords({ left: 3, waiting: 1 }, 'bid').text).toBe(
      '2 steps left before you can bid. 1 more waits for the auctioneer.',
    );
    expect(stepsLeftInWords({ left: 3, waiting: 2 }, 'bid').text).toBe(
      '1 step left before you can bid. 2 more wait for the auctioneer.',
    );
  });
});

describe('what a missed deadline after the auction does', () => {
  const auctionThat = (action: string | null) =>
    ({
      settings: { missedDeadlineAction: action ? { [action]: action } : null },
    }) as unknown as Auction;

  test('the auction ends', () => {
    expect(missedDeadlineInWords(auctionThat('END_AUCTION'))).toBe(
      'If the winner misses a deadline, the auction ends and nobody is awarded.',
    );
  });

  test('the auctioneer decides', () => {
    expect(missedDeadlineInWords(auctionThat('AWAIT_DECISION'))).toContain(
      'the auctioneer decides',
    );
  });

  test('nothing where the auction has no step after it', () => {
    expect(missedDeadlineInWords(auctionThat(null))).toBeNull();
  });
});
