import type { Auction } from '@oxneer/api';

import { auctionIn } from '../../../testing/auction-testing';

import { savedShapesOf } from '../editWizardMapping';

const DRAFT: Auction = { ...auctionIn('DRAFT'), settings: { timeZone: 'Asia/Kolkata' } } as Auction;

const softClose = (duration: string) => ({
  type: { SOFT_CLOSE_POLICY: 'Soft close' },
  duration,
  reference: { FROM_AUCTION_END_TIME: 'From the end' },
  limit: 3,
});

describe('the schedule in the shape the time track and the invitations still read', () => {
  test('an auction that is not scheduled has no start and no close: none is made up', () => {
    const shapes = savedShapesOf({ ...DRAFT, schedule: undefined, policies: [] } as Auction);

    expect(shapes.schedule.startTime).toBe('');
    expect(shapes.schedule.endTime).toBe('');
    expect(shapes.startTime).toBe('');
  });

  test('a scheduled auction has its start, on the auction’s clock', () => {
    const scheduled = {
      ...DRAFT,
      schedule: {
        startTime: '2027-01-10T04:30:00Z',
        endTime: '2027-01-10T06:30:00Z',
        endMode: { DURATION: 'Runs for a length' },
      },
      policies: [],
    } as unknown as Auction;

    const shapes = savedShapesOf(scheduled);

    expect(shapes.schedule.startTime).toBe('2027-01-10T10:00');
    expect(shapes.startTime).toBe('2027-01-10T10:00');
  });

  test('a soft close of an hour and a half extends by ninety minutes, not by thirty', () => {
    const held = { ...DRAFT, policies: [softClose('PT1H30M')] } as unknown as Auction;

    expect(savedShapesOf(held).schedule.extendMinutes).toBe('90');
    expect(
      savedShapesOf({ ...DRAFT, policies: [softClose('PT2M')] } as unknown as Auction).schedule
        .extendMinutes,
    ).toBe('2');
  });
});
