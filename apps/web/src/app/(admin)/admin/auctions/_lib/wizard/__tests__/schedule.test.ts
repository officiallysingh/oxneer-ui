import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_SCHEDULE,
  closeOf,
  isScheduled,
  latestCloseOf,
  rescheduleInputOf,
  savedSoftCloseOf,
  scheduleInputOf,
  scheduleProblemsOf,
  scheduleRules,
  scheduleValuesOf,
  softCloseSummary,
  withEndMode,
  zoneOfAuction,
  type ScheduleValues,
} from '../schedule';

const IST = 'Asia/Kolkata';
const NOW = new Date('2027-01-01T00:00:00+05:30');

/** A violation as the backend writes it. */
const violation = (property: string, message: string) => ({
  code: '400',
  message,
  details: `Invalid value for property ${property}`,
});

const BY_DURATION: ScheduleValues = {
  ...NEW_SCHEDULE,
  startTime: '2027-12-20T10:00',
  endMode: 'DURATION',
  duration: 'PT2H',
};
const BY_END_TIME: ScheduleValues = {
  ...NEW_SCHEDULE,
  startTime: '2027-12-20T10:00',
  endMode: 'TIME_RANGE',
  endTime: '2027-12-20T12:30',
};
const WITH_SOFT_CLOSE: ScheduleValues = {
  ...BY_DURATION,
  softClose: true,
  softCloseReference: 'FROM_AUCTION_END_TIME',
  softCloseMinutes: '2',
  softCloseLimit: '5',
};

// As the backend reads a scheduled auction back (recorded: auction-scheduled-duration-200.json).
const SCHEDULED: Auction = {
  ...auctionIn('SCHEDULED'),
  settings: { timeZone: IST },
  schedule: {
    startTime: '2027-12-20T10:00:00+05:30',
    endTime: '2027-12-20T12:00:00+05:30',
    endMode: { DURATION: 'Runs for a set time' },
  },
  policies: [
    {
      id: 'sc-1',
      type: { SOFT_CLOSE_POLICY: 'Soft Close Policy' },
      reference: { FROM_AUCTION_END_TIME: 'From Auction End Time' },
      duration: 'PT2M',
      limit: 5,
    },
  ],
} as unknown as Auction;

const problemsOf = (values: ScheduleValues, takesSoftClose = true) => {
  const checked = scheduleRules({ zone: IST, takesSoftClose, now: () => NOW }).safeParse(values);
  return checked.success
    ? []
    : checked.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
};

describe('a schedule that is not set yet', () => {
  test('starts without a start, running for two hours, with no soft close', () => {
    expect(NEW_SCHEDULE).toMatchObject({
      startTime: '',
      endMode: 'DURATION',
      duration: 'PT2H',
      softClose: false,
    });
    expect(scheduleValuesOf(auctionIn('DRAFT'))).toEqual(NEW_SCHEDULE);
    expect(isScheduled(auctionIn('DRAFT'))).toBe(false);
  });

  test('needs a start', () => {
    expect(problemsOf({ ...BY_DURATION, startTime: '' })).toEqual([
      'startTime: Set when the auction starts.',
    ]);
  });

  test('needs a start in the future, by the auction’s own clock', () => {
    // 05:00 in Kolkata is still before 00:00 UTC of that day.
    const now = () => new Date('2027-12-20T00:00:00Z');
    const rules = scheduleRules({ zone: IST, takesSoftClose: true, now });

    expect(rules.safeParse({ ...BY_DURATION, startTime: '2027-12-20T05:00' }).success).toBe(false);
    expect(rules.safeParse({ ...BY_DURATION, startTime: '2027-12-20T06:00' }).success).toBe(true);
    expect(problemsOf({ ...BY_DURATION, startTime: '2026-12-20T10:00' })).toEqual([
      'startTime: The start must be in the future.',
    ]);
  });

  test('that runs for a set time needs a time longer than nothing', () => {
    expect(problemsOf({ ...BY_DURATION, duration: 'PT0S' })).toEqual([
      'duration: The offer period must be longer than 0',
    ]);
    expect(problemsOf(BY_DURATION)).toEqual([]);
  });

  test('that ends at a set time needs an end after its start', () => {
    expect(problemsOf({ ...BY_END_TIME, endTime: '' })).toEqual([
      'endTime: Set the end date and time',
    ]);
    expect(problemsOf({ ...BY_END_TIME, endTime: '2027-12-20T10:00' })).toEqual([
      'endTime: Auction end time must be after start time',
    ]);
    expect(problemsOf(BY_END_TIME)).toEqual([]);
  });

  test('a duration left behind does not hold back a schedule that ends at a set time', () => {
    expect(problemsOf({ ...BY_END_TIME, duration: 'PT0S' })).toEqual([]);
  });

  test('a soft close adds at least a minute, at most a number of times of 1 or more', () => {
    expect(problemsOf({ ...WITH_SOFT_CLOSE, softCloseMinutes: '0' })).toEqual([
      'softCloseMinutes: A soft close must add at least 1 minute',
    ]);
    expect(problemsOf({ ...WITH_SOFT_CLOSE, softCloseMinutes: '' })).toEqual([
      'softCloseMinutes: A soft close must add at least 1 minute',
    ]);
    expect(problemsOf({ ...WITH_SOFT_CLOSE, softCloseLimit: '0' })).toEqual([
      'softCloseLimit: Give how many times at most, 1 or more, or leave it empty for no limit.',
    ]);
    expect(problemsOf({ ...WITH_SOFT_CLOSE, softCloseLimit: '' })).toEqual([]);
  });

  test('a soft close that is off, or not taken, is not checked', () => {
    const broken = { ...WITH_SOFT_CLOSE, softCloseMinutes: '0' };

    expect(problemsOf({ ...broken, softClose: false })).toEqual([]);
    expect(problemsOf(broken, false)).toEqual([]);
  });
});

describe('the first save of a schedule', () => {
  test('sends the start with the auction zone’s offset, and how long offers are taken', () => {
    expect(scheduleInputOf(BY_DURATION, IST, true)).toEqual({
      startTime: '2027-12-20T10:00:00+05:30',
      endMode: 'DURATION',
      offerDuration: 'PT2H',
    });
  });

  test('sends a set end in the auction’s zone too, and no duration', () => {
    expect(scheduleInputOf(BY_END_TIME, 'Asia/Dubai', true)).toEqual({
      startTime: '2027-12-20T10:00:00+04:00',
      endMode: 'TIME_RANGE',
      endTime: '2027-12-20T12:30:00+04:00',
    });
  });

  test('carries the soft close of an open auction, with its limit', () => {
    expect(scheduleInputOf(WITH_SOFT_CLOSE, IST, true).softClose).toEqual({
      reference: 'FROM_AUCTION_END_TIME',
      duration: 'PT2M',
      limit: 5,
    });
  });

  test('a soft close without a limit sends none', () => {
    const noLimit = { ...WITH_SOFT_CLOSE, softCloseLimit: '' };

    expect(scheduleInputOf(noLimit, IST, true).softClose).toEqual({
      reference: 'FROM_AUCTION_END_TIME',
      duration: 'PT2M',
    });
  });

  test('carries no soft close where the auction takes none', () => {
    expect(scheduleInputOf(WITH_SOFT_CLOSE, IST, false)).not.toHaveProperty('softClose');
    expect(scheduleInputOf({ ...WITH_SOFT_CLOSE, softClose: false }, IST, true)).not.toHaveProperty(
      'softClose',
    );
  });
});

describe('a saved schedule', () => {
  test('is read in the auction’s zone, its length worked out from start and end', () => {
    expect(isScheduled(SCHEDULED)).toBe(true);
    expect(zoneOfAuction(SCHEDULED)).toBe(IST);
    expect(scheduleValuesOf(SCHEDULED)).toEqual({
      startTime: '2027-12-20T10:00',
      endMode: 'DURATION',
      duration: 'PT2H',
      endTime: '2027-12-20T12:00',
      softClose: true,
      softCloseReference: 'FROM_AUCTION_END_TIME',
      softCloseMinutes: '2',
      softCloseLimit: '5',
    });
  });

  test('answered in the viewer’s zone is still shown on the auction’s clock', () => {
    const inUtc = {
      ...SCHEDULED,
      schedule: {
        startTime: '2027-12-20T04:30:00Z',
        endTime: '2027-12-20T06:30:00Z',
        endMode: { TIME_RANGE: 'Ends at a set time' },
      },
    } as unknown as Auction;

    expect(scheduleValuesOf(inUtc)).toMatchObject({
      startTime: '2027-12-20T10:00',
      endMode: 'TIME_RANGE',
      endTime: '2027-12-20T12:00',
    });
  });

  test('without a soft close keeps what a new one would start with, switched off', () => {
    const plain = { ...SCHEDULED, policies: [] } as unknown as Auction;

    expect(scheduleValuesOf(plain)).toMatchObject({ softClose: false, softCloseMinutes: '2' });
    expect(savedSoftCloseOf(plain)).toBeNull();
  });

  test('its soft close is read with its id; no limit is read as none', () => {
    expect(savedSoftCloseOf(SCHEDULED)).toEqual({
      id: 'sc-1',
      reference: 'FROM_AUCTION_END_TIME',
      minutes: 2,
      limit: 5,
    });
    const unlimited = {
      ...SCHEDULED,
      policies: [{ ...SCHEDULED.policies![0], limit: 0 }],
    } as unknown as Auction;
    expect(savedSoftCloseOf(unlimited)?.limit).toBeNull();
    expect(scheduleValuesOf(unlimited)).toMatchObject({ softClose: true, softCloseLimit: '' });
  });
});

describe('a reschedule', () => {
  const saved = scheduleValuesOf(SCHEDULED);

  test('of nothing sends nothing', () => {
    expect(rescheduleInputOf(saved, { ...saved }, IST)).toBeNull();
  });

  test('sends the start alone when only it moved', () => {
    expect(rescheduleInputOf(saved, { ...saved, startTime: '2027-12-21T09:30' }, IST)).toEqual({
      startTime: '2027-12-21T09:30:00+05:30',
    });
  });

  test('sends the length alone when only it changed', () => {
    expect(rescheduleInputOf(saved, { ...saved, duration: 'PT3H' }, IST)).toEqual({
      offerDuration: 'PT3H',
    });
  });

  test('a changed end mode goes with its own field', () => {
    expect(
      rescheduleInputOf(
        saved,
        { ...saved, endMode: 'TIME_RANGE', endTime: '2027-12-20T13:00' },
        IST,
      ),
    ).toEqual({ endMode: 'TIME_RANGE', endTime: '2027-12-20T13:00:00+05:30' });

    const byEnd = { ...saved, endMode: 'TIME_RANGE' as const };
    expect(
      rescheduleInputOf(byEnd, { ...byEnd, endMode: 'DURATION', duration: 'PT90M' }, IST),
    ).toEqual({
      endMode: 'DURATION',
      offerDuration: 'PT90M',
    });
  });

  test('an end at a set time is sent when it moved, and a length left behind is not', () => {
    const byEnd = { ...saved, endMode: 'TIME_RANGE' as const };

    expect(
      rescheduleInputOf(byEnd, { ...byEnd, endTime: '2027-12-20T14:00', duration: 'PT9H' }, IST),
    ).toEqual({ endTime: '2027-12-20T14:00:00+05:30' });
  });

  test('never sends the soft close: it is a policy of its own by then', () => {
    expect(
      rescheduleInputOf(saved, { ...saved, softClose: false, softCloseMinutes: '9' }, IST),
    ).toBeNull();
  });
});

describe('when a schedule closes', () => {
  test('after its length, or at its set end', () => {
    expect(closeOf(BY_DURATION, IST)?.toISOString()).toBe('2027-12-20T06:30:00.000Z');
    expect(closeOf(BY_END_TIME, IST)?.toISOString()).toBe('2027-12-20T07:00:00.000Z');
    expect(closeOf({ ...BY_DURATION, startTime: '' }, IST)).toBeNull();
  });

  test('at the latest, where late offers add to the end a limited number of times', () => {
    expect(latestCloseOf(WITH_SOFT_CLOSE, IST)?.toISOString()).toBe('2027-12-20T06:40:00.000Z');
  });

  test('has no latest close without a limit, from the latest offer, or without a soft close', () => {
    expect(latestCloseOf({ ...WITH_SOFT_CLOSE, softCloseLimit: '' }, IST)).toBeNull();
    expect(
      latestCloseOf({ ...WITH_SOFT_CLOSE, softCloseReference: 'FROM_LATEST_OFFER_TIME' }, IST),
    ).toBeNull();
    expect(latestCloseOf(BY_DURATION, IST)).toBeNull();
  });
});

describe('a change of the end mode', () => {
  test('to an end at a set time offers the end the length came to', () => {
    expect(withEndMode(BY_DURATION, 'TIME_RANGE', IST)).toMatchObject({
      endMode: 'TIME_RANGE',
      endTime: '2027-12-20T12:00',
    });
  });

  test('to a set length offers the time between start and end', () => {
    expect(withEndMode(BY_END_TIME, 'DURATION', IST)).toMatchObject({
      endMode: 'DURATION',
      duration: 'PT2H30M',
    });
  });

  test('keeps what the other mode held where nothing can be worked out', () => {
    expect(withEndMode({ ...BY_DURATION, startTime: '' }, 'TIME_RANGE', IST)).toMatchObject({
      endMode: 'TIME_RANGE',
      endTime: '',
    });
    expect(withEndMode({ ...BY_END_TIME, endTime: '' }, 'DURATION', IST)).toMatchObject({
      endMode: 'DURATION',
      duration: 'PT2H',
    });
  });
});

describe('a soft close in a line', () => {
  test.each([
    [
      { reference: 'FROM_AUCTION_END_TIME', minutes: 2, limit: 5 },
      'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
    ],
    [
      { reference: 'FROM_AUCTION_END_TIME', minutes: 1, limit: 1 },
      'Each late offer extends the auction by 1 minute from the end time, once at most',
    ],
    [
      { reference: 'FROM_LATEST_OFFER_TIME', minutes: 3, limit: null },
      'Each late offer extends the auction by 3 minutes from the time of that offer, with no limit',
    ],
  ] as const)('%j', (softClose, line) => {
    expect(softCloseSummary(softClose)).toBe(line);
  });
});

describe('a refused schedule', () => {
  test.each([
    ['startTime', 'startTime'],
    ['endTime', 'endTime'],
    ['offerDuration', 'duration'],
    ['softClose.extensionAtLeastAMinute', 'softCloseMinutes'],
    ['softClose.duration', 'softCloseMinutes'],
    ['softClose.limit', 'softCloseLimit'],
    ['softClose.reference', 'softCloseReference'],
  ])('about %s is shown at %s, in the backend’s sentence', (property, field) => {
    const error = refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
      violation(property, 'The backend’s sentence'),
    ]);

    expect(scheduleProblemsOf(error, 'DURATION')).toEqual([
      { field, message: 'The backend’s sentence' },
    ]);
  });

  test.each([
    ['schedule-needs-duration', 'DURATION', 'duration'],
    ['schedule-needs-end-time', 'TIME_RANGE', 'endTime'],
    ['schedule-end-not-after-start', 'TIME_RANGE', 'endTime'],
    ['schedule-shorter-than-price-rule-policies', 'DURATION', 'duration'],
    ['schedule-shorter-than-price-rule-policies', 'TIME_RANGE', 'endTime'],
    ['soft-close-needs-offer-rules', 'DURATION', 'softClose'],
    ['policy-not-for-mechanism', 'DURATION', 'softClose'],
    ['soft-close-already-set', 'DURATION', 'softClose'],
  ] as const)('%s of a schedule by %s is shown at %s', (code, endMode, field) => {
    expect(scheduleProblemsOf(refused(409, code, 'The backend’s sentence'), endMode)).toEqual([
      { field, message: 'The backend’s sentence' },
    ]);
  });

  test('about anything else names no field', () => {
    expect(
      scheduleProblemsOf(refused(409, 'auction-already-scheduled', 'Already'), 'DURATION'),
    ).toEqual([]);
    expect(scheduleProblemsOf(new Error('offline'), 'DURATION')).toEqual([]);
  });
});
