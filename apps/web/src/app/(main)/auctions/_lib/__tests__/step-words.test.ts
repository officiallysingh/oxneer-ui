import type { Auction } from '@oxneer/api';

import {
  closedInWords,
  missedDeadlineInWords,
  openInWords,
  sendInWords,
  stepsLeftInWords,
} from '../step-words';

describe('how far a person is from their first offer', () => {
  test('a missed step comes first: nothing else lets the person in without it', () => {
    expect(stepsLeftInWords({ left: 2, waiting: 0, missed: 1 }, 'bid')).toEqual({
      text: '1 step can no longer be done: its deadline has passed. Without it you cannot bid. Contact the auctioneer if you still want to take part.',
      tone: 'neutral',
    });
    expect(stepsLeftInWords({ left: 3, waiting: 1, missed: 2 }, 'ask').text).toBe(
      '2 steps can no longer be done: their deadlines have passed. Without them you cannot ask. Contact the auctioneer if you still want to take part.',
    );
  });

  test('nothing left: ready, in the auction’s word for an offer', () => {
    expect(stepsLeftInWords({ left: 0, waiting: 0, missed: 0 }, 'bid')).toEqual({
      text: 'You’re ready to bid.',
      tone: 'success',
    });
    expect(stepsLeftInWords({ left: 0, waiting: 0, missed: 0 }, 'ask').text).toBe(
      'You’re ready to ask.',
    );
  });

  test('steps left to do, one or several', () => {
    expect(stepsLeftInWords({ left: 1, waiting: 0, missed: 0 }, 'bid')).toEqual({
      text: '1 step left before you can bid.',
      tone: 'neutral',
    });
    expect(stepsLeftInWords({ left: 3, waiting: 0, missed: 0 }, 'ask').text).toBe(
      '3 steps left before you can ask.',
    );
  });

  test('everything left waits for the auctioneer: nothing for the person to do', () => {
    expect(stepsLeftInWords({ left: 1, waiting: 1, missed: 0 }, 'bid')).toEqual({
      text: 'Waiting for the auctioneer to confirm 1 step. You can bid once they have.',
      tone: 'info',
    });
    expect(stepsLeftInWords({ left: 2, waiting: 2, missed: 0 }, 'bid').text).toContain(
      'confirm 2 steps',
    );
  });

  test('some to do and some waiting: both are said, the waiting ones not counted as to do', () => {
    expect(stepsLeftInWords({ left: 3, waiting: 1, missed: 0 }, 'bid').text).toBe(
      '2 steps left before you can bid. 1 more waits for the auctioneer.',
    );
    expect(stepsLeftInWords({ left: 3, waiting: 2, missed: 0 }, 'bid').text).toBe(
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

describe('what opening a step is called', () => {
  test.each([
    ['a step to do', { how: 'COMPLETE' }, 'PENDING', 'Complete'],
    ['a skipped step', { how: 'COMPLETE' }, 'SKIPPED', 'Complete'],
    ['a rejected step', { how: 'COMPLETE' }, 'REJECTED', 'Send again'],
    ['a step that waits for the auctioneer', { how: 'CHANGE' }, 'SUBMITTED', 'Change'],
    ['a step that is done and can be changed', { how: 'CHANGE' }, 'COMPLETED', 'Change'],
    ['a step that is done for good', { how: 'NONE', why: 'NOT_CHANGEABLE' }, 'COMPLETED', 'View'],
    [
      'a rejected step past its deadline',
      { how: 'NONE', why: 'DEADLINE_PASSED' },
      'REJECTED',
      'View',
    ],
    ['a step someone only reads', { how: 'NONE', why: 'NOT_TAKING_PART' }, null, 'View'],
  ] as const)('%s: %s', (_what, work, state, expected) => {
    expect(openInWords({ work, state })).toBe(expected);
  });
});

describe('why nothing can be done in an open step', () => {
  test.each([
    ['NOT_TAKING_PART', 'You can do this step once you take part in the auction.'],
    ['NOT_OPENED', 'This step is for the winner of the auction.'],
    ['PHASE_OVER', 'The time for this step is over.'],
  ] as const)('%s', (why, expected) => {
    expect(closedInWords(why)).toBe(expected);
  });

  test.each(['DEADLINE_PASSED', 'MISSED', 'WAITS_FOR_EARLIER', 'NOT_CHANGEABLE'] as const)(
    '%s has a sentence of its own, or its kind says it',
    (why) => {
      expect(closedInWords(why)).toBeNull();
    },
  );
});

describe('what the button that sends a step says', () => {
  const FORM = 'FORM_STEP';
  const BANK = 'BANK_DETAIL_FORM_STEP';

  test.each([
    ['a form to do', FORM, { how: 'COMPLETE' }, 'PENDING', 'Send', 'Sending…'],
    ['a skipped form', FORM, { how: 'COMPLETE' }, 'SKIPPED', 'Send', 'Sending…'],
    ['a rejected form', FORM, { how: 'COMPLETE' }, 'REJECTED', 'Send again', 'Sending…'],
    ['a form that waits', FORM, { how: 'CHANGE' }, 'SUBMITTED', 'Save changes', 'Saving…'],
    ['a form that is done', FORM, { how: 'CHANGE' }, 'COMPLETED', 'Save changes', 'Saving…'],
    ['bank details to do', BANK, { how: 'COMPLETE' }, 'PENDING', 'Use this account', 'Sending…'],
    ['skipped bank details', BANK, { how: 'COMPLETE' }, 'SKIPPED', 'Use this account', 'Sending…'],
    ['bank details given', BANK, { how: 'CHANGE' }, 'COMPLETED', 'Save changes', 'Saving…'],
  ] as const)('%s', (_what, kind, work, state, send, sending) => {
    expect(sendInWords({ work, state, kind })).toEqual({ send, sending });
  });
});
