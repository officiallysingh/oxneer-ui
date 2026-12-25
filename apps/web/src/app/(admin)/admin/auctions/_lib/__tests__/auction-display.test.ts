import type { AuctionAttention } from '@oxneer/api';

import {
  attentionByAuction,
  auctioneerNamesOf,
  auctionTitle,
  extensionsLabel,
  lateLabel,
  livePriceOf,
  minutesLateOf,
  shortWordOf,
  statusSinceOf,
  waitingMarkOf,
} from '../auction-display';

describe('auctionTitle', () => {
  it('is the title, or a word for an auction that has none yet', () => {
    expect(auctionTitle({ title: '  Vintage watch ' })).toBe('Vintage watch');
    expect(auctionTitle({ title: '' })).toBe('Untitled auction');
    expect(auctionTitle({})).toBe('Untitled auction');
  });
});

describe('shortWordOf', () => {
  it('is one word for the access and the direction, whose labels are sentences', () => {
    expect(shortWordOf({ PUBLIC: 'Public - Any registered user can view and participate' })).toBe(
      'Public',
    );
    expect(
      shortWordOf({
        PRIVATE: 'Private - Only registered users the auctioneer invites can view and participate',
      }),
    ).toBe('Private');
    expect(shortWordOf({ FORWARD: 'Forward/Ascending Price - Sell side' })).toBe('Forward');
    expect(shortWordOf({ REVERSE: 'Reverse/Descending Price - Buy side' })).toBe('Reverse');
  });

  it('is the backend’s label for a value the screen does not know yet', () => {
    expect(shortWordOf({ INVITE_ONLY: 'By invitation' })).toBe('By invitation');
  });
});

describe('auctioneerNamesOf', () => {
  it('names each auctioneer, and one without a name by the username', () => {
    const auction = {
      auctioneers: [
        { username: 'kiran.shah', firstName: 'Kiran', lastName: 'Shah' },
        { username: 'meera.nair', firstName: 'Meera', lastName: '' },
        { username: 'desk.two', firstName: '', lastName: '' },
      ],
    };
    expect(auctioneerNamesOf(auction)).toEqual(['Kiran Shah', 'Meera', 'desk.two']);
  });

  it('is empty for an auction that names none', () => {
    expect(auctioneerNamesOf({ auctioneers: null })).toEqual([]);
    expect(auctioneerNamesOf({})).toEqual([]);
  });
});

describe('statusSinceOf', () => {
  const NOON_ON_10_DEC = Date.parse('2026-12-10T12:00:00+05:30');

  it('is the time of day for a change of today', () => {
    expect(statusSinceOf('2026-12-10T09:03:00+05:30', 'Asia/Kolkata', NOON_ON_10_DEC)).toBe(
      '9:03 AM IST',
    );
  });

  it('is the date for a change of an earlier day', () => {
    expect(statusSinceOf('2026-11-14T12:00:00+05:30', 'Asia/Kolkata', NOON_ON_10_DEC)).toBe(
      '14 Nov 2026',
    );
  });

  it('counts the day in the viewer’s zone, not the server’s', () => {
    // Half past eleven at night in India, read an hour later: yesterday there, the same day in UTC.
    const changedAt = '2026-12-09T23:30:00+05:30';
    const now = Date.parse('2026-12-10T00:30:00+05:30');
    expect(statusSinceOf(changedAt, 'Asia/Kolkata', now)).toBe('9 Dec 2026');
    expect(statusSinceOf(changedAt, 'UTC', now)).toBe('6:00 PM UTC');
  });

  it('is nothing when the backend names no time', () => {
    expect(statusSinceOf(null, 'Asia/Kolkata')).toBeNull();
    expect(statusSinceOf(undefined, 'Asia/Kolkata')).toBeNull();
  });
});

describe('the mark of a row something waits on', () => {
  const SETTLEMENT: AuctionAttention = {
    auctionId: 'a1',
    reason: { SETTLEMENT_OVERDUE: 'Settlement overdue' },
  };
  const DECISION: AuctionAttention = {
    auctionId: 'a1',
    reason: { DECISION_AWAITED: 'Waits for your decision' },
  };
  const NOTHING = attentionByAuction([]);

  it('is the platform’s reason for an auction it lists', () => {
    const attention = attentionByAuction([SETTLEMENT]);
    expect(waitingMarkOf({ id: 'a1' }, 'AWARDED', attention)).toBe('Settlement overdue');
  });

  it('names the longest overdue of two reasons: the list comes in that order', () => {
    const attention = attentionByAuction([SETTLEMENT, DECISION]);
    expect(waitingMarkOf({ id: 'a1' }, 'AWARDED', attention)).toBe('Settlement overdue');
  });

  it('marks a closed auction always: it waits for the decision on its award', () => {
    expect(waitingMarkOf({ id: 'a2' }, 'CLOSED', NOTHING)).toBe('Waits for your decision');
  });

  it('marks no other auction the platform does not list', () => {
    expect(waitingMarkOf({ id: 'a2' }, 'AWARDED', NOTHING)).toBeNull();
    expect(waitingMarkOf({ id: 'a2' }, 'LIVE', attentionByAuction([SETTLEMENT]))).toBeNull();
  });

  it('skips an entry that names no auction', () => {
    expect(attentionByAuction([{ reason: { START_OVERDUE: 'Start overdue' } }]).size).toBe(0);
  });
});

describe('a live auction off its schedule', () => {
  it('counts the whole minutes a start ran late', () => {
    expect(minutesLateOf('2026-12-10T09:00:00+05:30', '2026-12-10T09:03:20+05:30')).toBe(3);
    expect(lateLabel(3)).toBe('3 minutes late');
    expect(lateLabel(1)).toBe('1 minute late');
  });

  it('calls a start within the minute on time', () => {
    expect(minutesLateOf('2026-12-10T09:00:00+05:30', '2026-12-10T09:00:00+05:30')).toBeNull();
    expect(minutesLateOf('2026-12-10T09:00:00+05:30', '2026-12-10T09:00:40+05:30')).toBeNull();
  });

  it('says nothing before the auction started', () => {
    expect(minutesLateOf('2026-12-10T09:00:00+05:30', null)).toBeNull();
    expect(minutesLateOf(undefined, '2026-12-10T09:00:00+05:30')).toBeNull();
  });

  it('counts the extensions in words, and none as nothing', () => {
    expect(extensionsLabel(1)).toBe('1 extension');
    expect(extensionsLabel(4)).toBe('4 extensions');
    expect(extensionsLabel(0)).toBeNull();
    expect(extensionsLabel(null)).toBeNull();
  });
});

describe('the price a running round stands at', () => {
  it('is the standing price of an open round', () => {
    expect(livePriceOf({ type: 'OPEN_ROUND', standingPrice: 10_200 })).toEqual({
      kind: 'Standing',
      amount: 10_200,
    });
  });

  it('is the clock’s price of a clocked round', () => {
    expect(livePriceOf({ type: 'FIRST_ACCEPTANCE_ROUND', clock: { price: 9_800 } })).toEqual({
      kind: 'Clock',
      amount: 9_800,
    });
  });

  it('is none for a sealed round, and before the start', () => {
    expect(livePriceOf({ type: 'SEALED_ROUND' })).toBeNull();
    expect(livePriceOf(null)).toBeNull();
    expect(livePriceOf(undefined)).toBeNull();
  });
});
