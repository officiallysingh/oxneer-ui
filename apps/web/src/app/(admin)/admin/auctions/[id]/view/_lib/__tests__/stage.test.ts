/** @jest-environment node */
import type { Auction, AuctionStatusName } from '@oxneer/api';

import { AUCTION_STATUSES } from '@/lib/auction/status';
import { P, viewerOf, type Permission } from '@/lib/permissions';

import {
  TABS_TO_COME,
  countdownOf,
  offeredTabs,
  openTab,
  tabsOf,
  whoChanged,
  whyNoLinkedStep,
  type ViewTab,
} from '../stage';

function auctionIn(name: AuctionStatusName, more: Partial<Auction> = {}): Auction {
  return {
    id: 'auction-1',
    status: { type: { [name]: name }, changedAt: '2026-12-20T10:00:00+05:30', changedBy: 'asha' },
    ...more,
  } as unknown as Auction;
}

function viewerWith(permissions: readonly Permission[]) {
  return viewerOf({ username: 'viewer', permissions: [...permissions] } as Parameters<
    typeof viewerOf
  >[0]);
}

const SUPERADMIN = viewerWith(['platform.superadmin' as Permission]);
const READER = viewerWith([P.auctions.read]);

describe('tabsOf, for someone who may read everything', () => {
  const SETUP: ViewTab[] = ['overview', 'item', 'rules', 'steps'];

  it.each(['DRAFT', 'SCHEDULED'] as const)(
    'a %s auction has its setup and its history: nobody takes part yet',
    (status) => {
      expect(tabsOf(auctionIn(status), SUPERADMIN)).toEqual([...SETUP, 'history']);
    },
  );

  it('a published auction has its participants and its ledger', () => {
    expect(tabsOf(auctionIn('PUBLISHED'), SUPERADMIN)).toEqual([
      ...SETUP,
      'people',
      'ledger',
      'history',
    ]);
  });

  it('a live auction has the live monitor too', () => {
    expect(tabsOf(auctionIn('LIVE'), SUPERADMIN)).toEqual([
      ...SETUP,
      'people',
      'live',
      'ledger',
      'history',
    ]);
  });

  it.each(['CLOSED', 'AWARDED', 'SETTLED', 'FAILED', 'UNFULFILLED'] as const)(
    'a %s auction has its result in place of the monitor',
    (status) => {
      expect(tabsOf(auctionIn(status), SUPERADMIN)).toEqual([
        ...SETUP,
        'people',
        'result',
        'ledger',
        'history',
      ]);
    },
  );

  it('a cancelled auction has no result', () => {
    expect(tabsOf(auctionIn('CANCELLED'), SUPERADMIN)).toEqual([
      ...SETUP,
      'people',
      'ledger',
      'history',
    ]);
  });
});

describe('tabsOf, by what the viewer may read', () => {
  it('who only reads auctions sees the overview: every other part has a permission of its own', () => {
    for (const status of AUCTION_STATUSES) {
      expect(tabsOf(auctionIn(status), READER)).toEqual(['overview']);
    }
  });

  it.each([
    [P.auctionUnits.read, 'item'],
    [P.auctionPolicies.read, 'rules'],
    [P.auctionWorkflow.read, 'steps'],
    [P.participants.read, 'people'],
    [P.auctions.audit, 'history'],
  ] as const)('%s opens the tab “%s”', (permission, tab) => {
    const viewer = viewerWith([P.auctions.read, permission]);

    expect(tabsOf(auctionIn('PUBLISHED'), viewer)).toContain(tab);
  });

  it('the live monitor and the result are the participants’ offers: they need that permission', () => {
    const withoutOffers = viewerWith([P.auctions.read, P.participants.read]);
    const withOffers = viewerWith([P.auctions.read, P.offers.read]);

    expect(tabsOf(auctionIn('LIVE'), withoutOffers)).not.toContain('live');
    expect(tabsOf(auctionIn('AWARDED'), withoutOffers)).not.toContain('result');
    expect(tabsOf(auctionIn('LIVE'), withOffers)).toContain('live');
    expect(tabsOf(auctionIn('AWARDED'), withOffers)).toContain('result');
  });

  it('the ledger is read with the participants', () => {
    expect(tabsOf(auctionIn('SETTLED'), viewerWith([P.participants.read]))).toContain('ledger');
  });
});

describe('offeredTabs', () => {
  it('leaves out the tabs whose screens are not built yet, in every status', () => {
    for (const status of AUCTION_STATUSES) {
      const offered = offeredTabs(auctionIn(status), SUPERADMIN);

      for (const tab of TABS_TO_COME) expect(offered).not.toContain(tab);
    }
    expect(offeredTabs(auctionIn('LIVE'), SUPERADMIN)).toEqual([
      'overview',
      'item',
      'rules',
      'steps',
      'people',
      'history',
    ]);
  });
});

describe('openTab', () => {
  const offered: ViewTab[] = ['overview', 'rules', 'people'];

  it('is the tab the address names when it is offered', () => {
    expect(openTab('people', offered)).toBe('people');
  });

  it.each([null, '', 'nonsense', 'history', 'live'])(
    'is the overview for “%s”: nothing, no tab at all, or one that is not offered',
    (asked) => {
      expect(openTab(asked, offered)).toBe('overview');
    },
  );
});

describe('openTab for an address that names a participant', () => {
  const offered: ViewTab[] = ['overview', 'rules', 'people'];

  it('is the participants, whatever tab the address names: an email’s link names none', () => {
    expect(openTab(null, offered, true)).toBe('people');
    expect(openTab('rules', offered, true)).toBe('people');
  });

  it('is the tab asked for where the participants are not offered', () => {
    expect(openTab(null, ['overview', 'rules'], true)).toBe('overview');
    expect(openTab('rules', ['overview', 'rules'], true)).toBe('rules');
  });
});

describe('whyNoLinkedStep', () => {
  it('is nothing where the participants are shown', () => {
    const viewer = viewerWith([P.auctions.read, P.participants.read]);

    expect(whyNoLinkedStep(auctionIn('PUBLISHED'), viewer)).toBeNull();
  });

  it('says that the viewer may not read the participants', () => {
    expect(whyNoLinkedStep(auctionIn('AWARDED'), READER)).toBe(
      'This address leads to a participant’s step. You don’t have the permission to read the participants of this auction.',
    );
  });

  it.each(['DRAFT', 'SCHEDULED'] as const)(
    'says that a %s auction has no participants yet',
    (status) => {
      expect(whyNoLinkedStep(auctionIn(status), SUPERADMIN)).toBe(
        'This address leads to a participant’s step, but this auction has no participants: it is not published.',
      );
    },
  );
});

describe('countdownOf', () => {
  const schedule = {
    startTime: '2026-12-20T11:00:00+05:30',
    endTime: '2026-12-20T12:00:00+05:30',
  };

  it('a published auction counts down to its start', () => {
    expect(countdownOf(auctionIn('PUBLISHED', { schedule } as Partial<Auction>))).toEqual({
      label: 'Starts in',
      to: schedule.startTime,
      ended: 'About to start',
    });
  });

  it('a live auction counts down to its current close, which late offers move', () => {
    const movedClose = '2026-12-20T12:04:00+05:30';

    expect(
      countdownOf(auctionIn('LIVE', { schedule, closesAt: movedClose } as Partial<Auction>)),
    ).toEqual({ label: 'Closes in', to: movedClose, ended: 'About to close' });
  });

  it('a closed auction counts down to the time its award must be decided by', () => {
    const closed = auctionIn('CLOSED');
    closed.status.details = { confirmationDueAt: '2026-12-21T12:00:00+05:30', onLapse: 'FAIL' };

    expect(countdownOf(closed)).toEqual({
      label: 'Award to decide in',
      to: '2026-12-21T12:00:00+05:30',
      ended: 'The time to decide is over',
    });
  });

  it.each([
    'DRAFT',
    'SCHEDULED',
    'AWARDED',
    'SETTLED',
    'CANCELLED',
    'FAILED',
    'UNFULFILLED',
  ] as const)('a %s auction counts down to nothing', (status) => {
    expect(
      countdownOf(auctionIn(status, { schedule, closesAt: schedule.endTime } as Partial<Auction>)),
    ).toBeNull();
  });

  it('counts down to nothing when the backend names no time', () => {
    expect(countdownOf(auctionIn('PUBLISHED'))).toBeNull();
    expect(countdownOf(auctionIn('LIVE'))).toBeNull();
    expect(countdownOf(auctionIn('CLOSED'))).toBeNull();
  });
});

describe('whoChanged', () => {
  it('names the person who set the status', () => {
    expect(whoChanged(auctionIn('PUBLISHED').status)).toBe('asha');
  });

  it('says “the platform” for a status one of its jobs set', () => {
    const live = auctionIn('LIVE');
    live.status.changedBy = 'system';

    expect(whoChanged(live.status)).toBe('the platform');
  });

  it('is nothing when the backend names nobody', () => {
    const draft = auctionIn('DRAFT');
    draft.status.changedBy = '';

    expect(whoChanged(draft.status)).toBeNull();
  });
});
