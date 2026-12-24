import type { Auction, Schemas } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  deviceTimeZone,
  formatAuctionTime,
  formatDate,
  formatDateTime,
  formatTimeOfDay,
  serverClockOffset,
  showSameClock,
} from '../time';

const TEN_IN_INDIA = '2026-12-20T10:00:00+05:30';

describe('formatDateTime', () => {
  test('shows the instant in the zone asked for, with the zone’s short name', () => {
    expect(formatDateTime(TEN_IN_INDIA, 'Asia/Kolkata')).toBe('20 Dec 2026, 10:00 AM IST');
    expect(formatDateTime(TEN_IN_INDIA, 'Asia/Dubai')).toBe('20 Dec 2026, 8:30 AM GST');
    expect(formatDateTime(TEN_IN_INDIA, 'UTC')).toBe('20 Dec 2026, 4:30 AM UTC');
  });

  test('shows the same instant whatever offset the backend wrote it in', () => {
    const inTokyo = '2026-12-20T13:30:00+09:00';

    expect(formatDateTime(inTokyo, 'Asia/Kolkata')).toBe(
      formatDateTime(TEN_IN_INDIA, 'Asia/Kolkata'),
    );
  });

  test('moves the date where the zone is on another day', () => {
    const lateInIndia = '2026-12-20T23:30:00+05:30';

    expect(formatDateTime(lateInIndia, 'Asia/Singapore')).toBe('21 Dec 2026, 2:00 AM GMT+8');
  });

  test('takes a Date as well', () => {
    expect(formatDateTime(new Date(TEN_IN_INDIA), 'Asia/Kolkata')).toBe(
      '20 Dec 2026, 10:00 AM IST',
    );
  });

  test('shows noon and midnight as 12', () => {
    expect(formatTimeOfDay('2026-12-20T12:05:00+05:30', 'Asia/Kolkata')).toBe('12:05 PM IST');
    expect(formatTimeOfDay('2026-12-20T00:05:00+05:30', 'Asia/Kolkata')).toBe('12:05 AM IST');
  });

  test('shows the start of a recorded auction', () => {
    const auction = recordedAnswer('066-auction-LIVE.json').body as Auction;

    const start = formatDateTime(auction.schedule?.startTime ?? '', auction.settings.timeZone);

    expect(auction.schedule?.startTime).toBe('2026-12-24T13:19:07.547+05:30');
    expect(start).toBe('24 Dec 2026, 1:19 PM IST');
  });
});

describe('formatDate and formatTimeOfDay', () => {
  test('are the two halves of formatDateTime', () => {
    expect(formatDate(TEN_IN_INDIA, 'Asia/Kolkata')).toBe('20 Dec 2026');
    expect(formatTimeOfDay(TEN_IN_INDIA, 'Asia/Kolkata')).toBe('10:00 AM IST');
  });
});

describe('every zone an auction can have', () => {
  const zones = recordedAnswer('193-model-time-zones.json').body as Schemas['TimeZoneOption'][];

  test.each(zones)('$value shows the clock of its offset $offset', (zone) => {
    const sign = zone.offset?.startsWith('-') ? -1 : 1;
    const [hours, minutes] = (zone.offset ?? '').slice(1).split(':').map(Number);
    const offsetMinutes = sign * ((hours ?? 0) * 60 + (minutes ?? 0));
    const noonUtc = Date.UTC(2026, 11, 20, 12, 0);
    const shifted = new Date(noonUtc + offsetMinutes * 60_000);

    const shown = formatTimeOfDay(new Date(noonUtc), zone.value ?? '');

    const hour = shifted.getUTCHours() % 12 || 12;
    const minute = String(shifted.getUTCMinutes()).padStart(2, '0');
    const dayPeriod = shifted.getUTCHours() < 12 ? 'AM' : 'PM';
    expect(shown.startsWith(`${hour}:${minute} ${dayPeriod} `)).toBe(true);
  });
});

describe('the auction’s own time beside the viewer’s', () => {
  test('is null when both zones show the same clock', () => {
    expect(formatAuctionTime(TEN_IN_INDIA, 'Asia/Kolkata', 'Asia/Kolkata')).toBeNull();
  });

  test('is null for two names of one zone', () => {
    expect(showSameClock(TEN_IN_INDIA, 'Asia/Calcutta', 'Asia/Kolkata')).toBe(true);
    expect(formatAuctionTime(TEN_IN_INDIA, 'Asia/Calcutta', 'Asia/Kolkata')).toBeNull();
  });

  test('is the time in the auction’s zone when the viewer is elsewhere', () => {
    expect(formatAuctionTime(TEN_IN_INDIA, 'Asia/Dubai', 'Asia/Kolkata')).toBe(
      '20 Dec 2026, 10:00 AM IST',
    );
  });

  test('follows daylight saving: London and UTC agree in winter only', () => {
    expect(showSameClock('2026-12-20T10:00:00Z', 'Europe/London', 'UTC')).toBe(true);
    expect(showSameClock('2026-06-20T10:00:00Z', 'Europe/London', 'UTC')).toBe(false);
  });
});

describe('deviceTimeZone', () => {
  test('names a zone a time can be shown in', () => {
    expect(() => formatDateTime(TEN_IN_INDIA, deviceTimeZone())).not.toThrow();
  });
});

describe('serverClockOffset', () => {
  const answeredAt = new Date('2026-12-24T13:00:00+05:30').getTime();

  test('is how far the server is ahead of a device that runs behind', () => {
    expect(serverClockOffset('2026-12-24T13:00:40+05:30', answeredAt)).toBe(40_000);
  });

  test('is negative for a device that runs ahead', () => {
    expect(serverClockOffset('2026-12-24T12:59:45+05:30', answeredAt)).toBe(-15_000);
  });

  test('is nothing where the two clocks agree, whatever offset the server writes in', () => {
    expect(serverClockOffset('2026-12-24T07:30:00Z', answeredAt)).toBe(0);
  });

  test('is measured against the device’s time now when no arrival time is given', () => {
    jest.useFakeTimers().setSystemTime(answeredAt);

    expect(serverClockOffset('2026-12-24T13:00:05+05:30')).toBe(5_000);

    jest.useRealTimers();
  });
});
