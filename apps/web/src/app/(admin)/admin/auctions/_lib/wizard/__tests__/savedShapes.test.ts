import type { Auction } from '@oxneer/api';

import { auctionIn } from '../../../testing/auction-testing';

import { savedBasicsOf, savedScheduleOf } from '../savedShapes';

const DRAFT: Auction = { ...auctionIn('DRAFT'), settings: { timeZone: 'Asia/Kolkata' } } as Auction;

const softClose = (duration: string) => ({
  id: 'soft-close-1',
  type: { SOFT_CLOSE_POLICY: 'Soft close' },
  duration,
  reference: { FROM_AUCTION_END_TIME: 'From the end' },
  limit: 3,
});

describe('the schedule in the shape the time track still reads', () => {
  test('an auction that is not scheduled has no start and no close: none is made up', () => {
    const schedule = savedScheduleOf({ ...DRAFT, schedule: undefined, policies: [] } as Auction);

    expect(schedule.startTime).toBe('');
    expect(schedule.endTime).toBe('');
    expect(schedule.softCloseEnabled).toBe(false);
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

    const schedule = savedScheduleOf(scheduled);

    expect(schedule.startTime).toBe('2027-01-10T10:00');
    expect(schedule.endTime).toBe('2027-01-10T12:00');
    expect(schedule.endMode).toBe('DURATION');
    expect([schedule.durationHours, schedule.durationMinutes]).toEqual(['2', '0']);
  });

  test('a soft close of an hour and a half extends by ninety minutes, not by thirty', () => {
    const held = { ...DRAFT, policies: [softClose('PT1H30M')] } as unknown as Auction;

    expect(savedScheduleOf(held)).toEqual(
      expect.objectContaining({
        softCloseEnabled: true,
        extendMinutes: '90',
        extensionReference: 'FROM_AUCTION_END_TIME',
        limitEnabled: true,
        extensionLimit: '3',
      }),
    );
    expect(
      savedScheduleOf({ ...DRAFT, policies: [softClose('PT2M')] } as unknown as Auction)
        .extendMinutes,
    ).toBe('2');
  });
});

describe('the Basics form of a saved auction', () => {
  const saved = {
    ...DRAFT,
    title: 'Steel coils',
    direction: { REVERSE: 'Reverse' },
    accessibility: { PRIVATE: 'By invitation' },
    settings: { timeZone: 'Asia/Kolkata', currency: 'INR' },
  } as unknown as Auction;

  test('holds what the auction says', () => {
    expect(savedBasicsOf(saved).basics).toEqual(
      expect.objectContaining({
        title: 'Steel coils',
        direction: 'REVERSE',
        accessibility: 'PRIVATE',
        timeZone: 'Asia/Kolkata',
        currencyUnit: 'INR',
      }),
    );
  });

  test.each([
    ['SINGLE_UNIT', true],
    ['BUNDLE', true],
    ['MULTI_UNIT', false],
  ])('a unit of type %s is one the wizard understands: %s', (type, supported) => {
    const unit = {
      id: 'unit-1',
      type: { [type]: type },
      name: 'Coils',
      openingPrice: 1000,
      item: { id: 'item-1', name: 'Coil', quantity: 1 },
    };

    expect(savedBasicsOf({ ...saved, unit } as unknown as Auction).unit).toEqual({
      rawType: type,
      supported,
    });
  });

  test('an auction with no unit yet is one the wizard understands', () => {
    expect(savedBasicsOf({ ...saved, unit: undefined } as Auction).unit).toEqual({
      rawType: '',
      supported: true,
    });
  });
});
