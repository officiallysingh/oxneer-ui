/** @jest-environment node */
import type { Auction, AuctionStatusName, Step } from '@oxneer/api';

import {
  closeOf,
  emailingOf,
  entryOf,
  roundFactsOf,
  statusNoteOf,
  timesInWords,
} from '../overview';

const START = '2026-12-20T10:00:00+05:30';
const END = '2026-12-20T11:00:00+05:30';

type Parts = Partial<Omit<Auction, 'status'>> & { details?: Record<string, string> };

function auction(status: AuctionStatusName, { details, ...parts }: Parts = {}): Auction {
  return {
    id: 'a1',
    status: { type: { [status]: status }, changedAt: START, details },
    schedule: { startTime: START, endTime: END, endMode: { DURATION: 'Runs for a set time' } },
    closesAt: END,
    entryClosesAt: START,
    settings: { currency: 'INR', timeZone: 'Asia/Kolkata', roundingMode: 'HALF_UP' },
    ...parts,
  } as unknown as Auction;
}

const OPEN_ROUND = {
  number: 1,
  type: 'OPEN_ROUND',
  status: { ACTIVE: 'Active' },
  opensAt: START,
  closesAt: END,
  extensions: 0,
  standingPrice: 10000,
} as NonNullable<Auction['round']>;

describe('timesInWords', () => {
  it.each([
    [1, 'once'],
    [2, 'twice'],
    [3, '3 times'],
    [12, '12 times'],
  ])('%d is "%s"', (count, words) => {
    expect(timesInWords(count)).toBe(words);
  });
});

describe('closeOf', () => {
  it('is the scheduled end while nothing moved it', () => {
    expect(closeOf(auction('PUBLISHED'))).toEqual({
      scheduled: END,
      current: END,
      movedBy: null,
      extensions: 0,
      latestPossible: null,
    });
  });

  it('is the same instant written in another zone', () => {
    const close = closeOf(auction('LIVE', { closesAt: '2026-12-20T05:30:00Z', round: OPEN_ROUND }));

    expect(close.movedBy).toBeNull();
  });

  it('says that late offers moved it, how often, and how far it can still move', () => {
    const moved = auction('LIVE', {
      closesAt: '2026-12-20T11:04:00+05:30',
      latestPossibleClose: '2026-12-20T11:30:00+05:30',
      round: { ...OPEN_ROUND, closesAt: '2026-12-20T11:04:00+05:30', extensions: 2 },
    });

    expect(closeOf(moved)).toEqual({
      scheduled: END,
      current: '2026-12-20T11:04:00+05:30',
      movedBy: 'late-offers',
      extensions: 2,
      latestPossible: '2026-12-20T11:30:00+05:30',
    });
  });

  it('says that a late start moved it, where the whole run moved with the start', () => {
    const late = auction('LIVE', {
      closesAt: '2026-12-20T11:00:20+05:30',
      round: {
        ...OPEN_ROUND,
        opensAt: '2026-12-20T10:00:20+05:30',
        closesAt: '2026-12-20T11:00:20+05:30',
      },
    });

    expect(closeOf(late).movedBy).toBe('late-start');
  });

  it('says that the clock closed it, not a late start, where a clock round ended before the scheduled end', () => {
    const accepted = auction('CLOSED', {
      closesAt: '2026-12-20T10:20:00+05:30',
      round: {
        ...OPEN_ROUND,
        type: 'FIRST_ACCEPTANCE_ROUND',
        closesAt: '2026-12-20T10:20:00+05:30',
        extensions: 0,
      },
    });

    expect(closeOf(accepted).movedBy).toBe('clock');
  });

  it('gives no cause it does not know: a close that differs with no late offer, late start or clock', () => {
    const odd = auction('LIVE', {
      closesAt: '2026-12-20T11:10:00+05:30',
      round: { ...OPEN_ROUND, closesAt: '2026-12-20T11:10:00+05:30', extensions: 0 },
    });

    expect(closeOf(odd).movedBy).toBe('other');
  });

  it('has nothing before the auction is scheduled', () => {
    const draft = auction('DRAFT', { schedule: undefined, closesAt: undefined });

    expect(closeOf(draft)).toMatchObject({ scheduled: null, current: null, movedBy: null });
  });
});

describe('entryOf', () => {
  it('is when the auction can no longer be entered, with the rule in the backend’s words', () => {
    const published = auction('PUBLISHED', {
      settings: {
        entryClose: { type: { AT_START: 'Nobody enters once the auction has started' } },
      } as Auction['settings'],
    });

    expect(entryOf(published)).toEqual({
      closesAt: START,
      rule: 'Nobody enters once the auction has started',
    });
  });

  it('has no rule before publishing asked for one', () => {
    expect(entryOf(auction('SCHEDULED'))).toEqual({ closesAt: START, rule: null });
  });
});

describe('roundFactsOf', () => {
  it('has no round before the start', () => {
    expect(roundFactsOf(auction('PUBLISHED'))).toBeNull();
  });

  it('describes an open round that takes offers', () => {
    expect(roundFactsOf(auction('LIVE', { round: OPEN_ROUND }))).toEqual({
      kind: 'Open offers',
      state: { name: 'ACTIVE', label: 'Taking offers', tone: 'success' },
      opensAt: START,
      startedLate: false,
      closesAt: END,
      extensions: 0,
      standingPrice: 10000,
      clock: null,
    });
  });

  it.each([
    ['SEALED_ROUND', 'Sealed offers'],
    ['FIRST_ACCEPTANCE_ROUND', 'Clock, first acceptance'],
    ['LAST_REMAINING_ROUND', 'Clock, last remaining'],
  ] as const)('names a %s', (type, kind) => {
    expect(roundFactsOf(auction('LIVE', { round: { ...OPEN_ROUND, type } }))?.kind).toBe(kind);
  });

  it.each([
    ['CLEARED', 'Closed', 'muted'],
    ['VOID', 'Cancelled', 'destructive'],
  ] as const)('a round that is %s is "%s"', (name, label, tone) => {
    const round = { ...OPEN_ROUND, status: { [name]: label } } as typeof OPEN_ROUND;

    expect(roundFactsOf(auction('FAILED', { round }))?.state).toEqual({ name, label, tone });
  });

  it('says that the auction started late', () => {
    const round = { ...OPEN_ROUND, opensAt: '2026-12-20T10:00:20+05:30' };

    expect(roundFactsOf(auction('LIVE', { round }))?.startedLate).toBe(true);
  });

  it('carries the clock of a clocked round, and what moves next', () => {
    const round = {
      ...OPEN_ROUND,
      type: 'FIRST_ACCEPTANCE_ROUND',
      clock: { price: 9800, tick: 2, nextPrice: 9700, nextChangeAt: '2026-12-20T10:03:00+05:30' },
    } as typeof OPEN_ROUND;

    expect(roundFactsOf(auction('LIVE', { round }))?.clock).toEqual({
      price: 9800,
      tick: 2,
      nextPrice: 9700,
      nextChangeAt: '2026-12-20T10:03:00+05:30',
    });
  });
});

describe('statusNoteOf', () => {
  const STEPS = [{ id: 's9', name: 'Winning amount' }] as unknown as Step[];

  it.each(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'LIVE', 'AWARDED', 'SETTLED'] as const)(
    'a %s auction carries nothing to say',
    (status) => {
      expect(statusNoteOf(auction(status))).toBeNull();
    },
  );

  it('a cancellation says its cause and the reason every participant was emailed', () => {
    const cancelled = auction('CANCELLED', {
      details: { cause: 'MANUAL', reason: 'The item was withdrawn' },
    });

    expect(statusNoteOf(cancelled)).toEqual({
      tone: 'destructive',
      title: 'Cancelled by the auctioneer',
      text: null,
      dueAt: null,
      quote: { label: 'The reason every participant was emailed', text: 'The item was withdrawn' },
    });
  });

  it('a cancellation by the platform has its cause and no reason of a person', () => {
    const cancelled = auction('CANCELLED', {
      details: { cause: 'PARTICIPATION_REQUIREMENT_NOT_MET', reason: 'Too few participants' },
    });

    expect(statusNoteOf(cancelled)).toMatchObject({
      title: 'Cancelled: too few participants',
      quote: { label: 'What every participant was emailed', text: 'Too few participants' },
    });
  });

  it('a closed auction says until when the award can be decided and what happens then', () => {
    const closed = auction('CLOSED', {
      details: { confirmationDueAt: '2026-12-21T11:00:00+05:30', onLapse: 'FAIL' },
    });

    expect(statusNoteOf(closed)).toEqual({
      tone: 'warning',
      title: 'The award waits for a decision',
      text: 'If nobody confirms or rejects it by then, the auction fails and nobody wins.',
      dueAt: '2026-12-21T11:00:00+05:30',
      quote: null,
    });
    expect(
      statusNoteOf(
        auction('CLOSED', {
          details: { confirmationDueAt: '2026-12-21T11:00:00+05:30', onLapse: 'AWARD' },
        }),
      )?.text,
    ).toBe('If nobody confirms or rejects it by then, the award is confirmed by itself.');
  });

  it('a failure says its cause, and the auctioneer’s reason for a rejected award', () => {
    expect(statusNoteOf(auction('FAILED', { details: { cause: 'NO_OFFERS' } }))).toEqual({
      tone: 'muted',
      title: 'No offers were made',
      text: 'The auction ended without a winner.',
      dueAt: null,
      quote: null,
    });
    expect(
      statusNoteOf(
        auction('FAILED', { details: { cause: 'AWARD_REJECTED', reason: 'The price is too low' } }),
      ),
    ).toMatchObject({
      title: 'The award was rejected',
      quote: { label: 'The auctioneer’s reason', text: 'The price is too low' },
    });
  });

  it('a failure whose cause the viewer is not told still says how it ended', () => {
    expect(statusNoteOf(auction('FAILED'))).toMatchObject({
      title: 'The auction ended without a winner',
      text: null,
    });
  });

  it('an unfulfilled auction names the step the winner missed', () => {
    const unfulfilled = auction('UNFULFILLED', { details: { stepId: 's9' } });

    expect(statusNoteOf(unfulfilled, STEPS)).toEqual({
      tone: 'destructive',
      title: 'The winner missed a mandatory step',
      text: '“Winning amount” was not completed by its deadline, so the award was not fulfilled.',
      dueAt: null,
      quote: null,
    });
  });

  it('without the steps it says so without the name', () => {
    const unfulfilled = auction('UNFULFILLED', { details: { stepId: 's9' } });

    expect(statusNoteOf(unfulfilled)?.text).toBe(
      'A step after the auction was not completed by its deadline, so the award was not fulfilled.',
    );
    expect(statusNoteOf(unfulfilled, [])?.text).toContain('A step after the auction');
  });
});

describe('emailingOf', () => {
  const person = (username: string, more: object = {}) => ({
    username,
    firstName: 'Asha',
    lastName: 'Rao',
    emailId: `${username}@example.com`,
    enabled: true,
    deleted: false,
    ...more,
  });

  it('someone is emailed while one named account is enabled and not deleted', () => {
    const named = auction('PUBLISHED', {
      auctioneers: [person('asha'), person('kiran', { enabled: false })],
    });

    expect(emailingOf(named)).toBe('someone');
  });

  it('nobody is left when every named account is disabled or deleted', () => {
    const named = auction('PUBLISHED', {
      auctioneers: [person('asha', { deleted: true }), person('kiran', { enabled: false })],
    });

    expect(emailingOf(named)).toBe('nobody-left');
  });

  it('nobody is named on an auction still being set up', () => {
    expect(emailingOf(auction('DRAFT', { auctioneers: [] }))).toBe('nobody-named');
  });

  it('is not known to a viewer who may see none of the accounts', () => {
    const hidden = auction('PUBLISHED', {
      auctioneers: undefined,
      settings: { auctioneers: ['asha'] } as Auction['settings'],
    });

    expect(emailingOf(hidden)).toBe('unknown');
  });
});
