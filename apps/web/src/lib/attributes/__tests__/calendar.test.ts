import { DAY_OPTIONS, MONTH_OPTIONS, formatCalendar } from '../calendar';

describe('formatCalendar', () => {
  it.each([
    ['LOCAL_DATE', '2026-12-01', '1 Dec 2026'],
    ['LOCAL_DATE', '2024-02-29', '29 Feb 2024'],
    ['LOCAL_TIME', '10:30', '10:30 AM'],
    ['LOCAL_TIME', '00:05', '12:05 AM'],
    ['LOCAL_TIME', '12:00', '12:00 PM'],
    ['LOCAL_TIME', '23:59:00', '11:59 PM'],
    ['LOCAL_TIME', '14:30:15', '2:30:15 PM'],
    ['LOCAL_TIME', '14:30:15.250', '2:30:15 PM'],
    ['LOCAL_DATE_TIME', '2026-12-01T10:30', '1 Dec 2026, 10:30 AM'],
    ['LOCAL_DATE_TIME', '2026-12-01T18:05:00', '1 Dec 2026, 6:05 PM'],
    ['OFFSET_DATE_TIME', '2026-12-01T10:30:00+05:30', '1 Dec 2026, 10:30 AM (+05:30)'],
    ['OFFSET_DATE_TIME', '2026-12-01T10:30:00-08:00', '1 Dec 2026, 10:30 AM (-08:00)'],
    ['OFFSET_DATE_TIME', '2026-12-01T10:30:00Z', '1 Dec 2026, 10:30 AM (UTC)'],
    ['OFFSET_TIME', '10:30+05:30', '10:30 AM (+05:30)'],
    ['OFFSET_TIME', '22:15:00Z', '10:15 PM (UTC)'],
    ['YEAR', '2026', '2026'],
    ['YEAR_MONTH', '2025-11', 'Nov 2025'],
    ['MONTH', 'MAY', 'May'],
    ['DAY_OF_WEEK', 'MONDAY', 'Monday'],
  ] as const)('%s %s reads "%s"', (dataType, text, shown) => {
    expect(formatCalendar(dataType, text)).toBe(shown);
  });

  it('shows a time as it was written, in no zone of the device', () => {
    // The same text whatever zone the test runs in: nothing is converted.
    expect(formatCalendar('OFFSET_DATE_TIME', '2026-01-01T00:15:00+05:30')).toBe(
      '1 Jan 2026, 12:15 AM (+05:30)',
    );
  });

  it.each([
    ['LOCAL_DATE', 'tomorrow'],
    ['LOCAL_DATE', '2026-13-01'],
    ['LOCAL_DATE', '2026-00-10'],
    ['LOCAL_DATE', '2026-12-00'],
    ['LOCAL_DATE', '2026-12-32'],
    ['LOCAL_DATE', '2026-12-01T10:30'],
    ['LOCAL_TIME', '25:00'],
    ['LOCAL_TIME', '10:61'],
    ['LOCAL_TIME', '10:30+05:30'],
    ['LOCAL_DATE_TIME', '2026-12-01'],
    ['LOCAL_DATE_TIME', '2026-12-01T10:30T11:00'],
    ['LOCAL_TIME', '10:30:61'],
    ['YEAR_MONTH', '2025-13'],
    ['OFFSET_DATE_TIME', '2026-12-01T10:30:00'],
    ['OFFSET_TIME', '10:30'],
    ['YEAR_MONTH', '2025-11-03'],
    ['YEAR', 'next year'],
    ['MONTH', 'SMARCH'],
    ['DAY_OF_WEEK', 'SOMEDAY'],
  ] as const)('%s does not read "%s"', (dataType, text) => {
    expect(formatCalendar(dataType, text)).toBeNull();
  });

  it('is asked only about the calendar', () => {
    expect(formatCalendar('STRING', '2026-12-01')).toBeNull();
    expect(formatCalendar('DURATION', 'PT2H')).toBeNull();
  });

  it('names the months and the days in the order of the calendar', () => {
    expect(MONTH_OPTIONS).toHaveLength(12);
    expect(MONTH_OPTIONS[0]).toEqual({ value: 'JANUARY', label: 'January' });
    expect(MONTH_OPTIONS[11]).toEqual({ value: 'DECEMBER', label: 'December' });
    expect(DAY_OPTIONS.map((day) => day.label)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
  });
});
