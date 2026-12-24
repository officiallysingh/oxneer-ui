import { recordedAnswer, recordedAnswerFiles } from '@oxneer/api/testing';

import {
  durationToSeconds,
  formatDuration,
  formatTimeLeft,
  toDuration,
  toDurationInput,
  type DurationInput,
} from '../duration';

/**
 * A length of time in days and smaller. A text with years or months (`P1Y6M`, the value of a
 * `PERIOD` property in a recorded listing) is a period of the calendar and has no length in seconds.
 */
const WRITTEN_AS_DURATION = /^P(?=[T\d])(?:\d+D)?(?:T[\d.HMS]+)?$/;

/** Every text in the recorded answers that is written as a duration. */
function recordedDurations(): string[] {
  const found = new Set<string>();
  const collect = (value: unknown): void => {
    if (typeof value === 'string' && WRITTEN_AS_DURATION.test(value)) found.add(value);
    if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  for (const file of recordedAnswerFiles()) collect(recordedAnswer(file).body);
  return [...found].sort();
}

describe('durationToSeconds', () => {
  test.each([
    ['PT30S', 30],
    ['PT2M', 120],
    ['PT1H', 3600],
    ['P1D', 86400],
    ['PT72H', 259200],
    ['P1DT2H3M4S', 93784],
    ['PT1H30M', 5400],
    ['PT0.5S', 0.5],
    ['PT0S', 0],
  ])('%s is %p seconds', (iso, seconds) => {
    expect(durationToSeconds(iso)).toBe(seconds);
  });

  test.each(['', 'P', 'PT', '2M', 'PT2', 'two minutes', 'PT-5S', 'P1M'])('refuses "%s"', (text) => {
    expect(() => durationToSeconds(text)).toThrow(RangeError);
  });
});

describe('formatDuration', () => {
  test.each([
    ['PT30S', '30 seconds'],
    ['PT1S', '1 second'],
    ['PT2M', '2 minutes'],
    ['PT1M', '1 minute'],
    ['PT2H', '2 hours'],
    ['P1D', '1 day'],
    ['PT90M', '1 hour 30 minutes'],
    ['PT3661S', '1 hour 1 minute 1 second'],
    ['PT0S', '0 seconds'],
  ])('%s reads "%s"', (iso, words) => {
    expect(formatDuration(iso)).toBe(words);
  });

  test('shows the days the backend writes as hours', () => {
    expect(formatDuration('PT72H')).toBe('3 days');
    expect(formatDuration('PT25H')).toBe('1 day 1 hour');
  });
});

describe('a duration in a form', () => {
  test.each<[string, DurationInput]>([
    ['PT30S', { amount: 30, unit: 'seconds' }],
    ['PT2M', { amount: 2, unit: 'minutes' }],
    ['PT90M', { amount: 90, unit: 'minutes' }],
    ['PT1H', { amount: 1, unit: 'hours' }],
    ['PT72H', { amount: 3, unit: 'days' }],
    ['PT90S', { amount: 90, unit: 'seconds' }],
    ['PT0S', { amount: 0, unit: 'seconds' }],
  ])('%s is edited as %p', (iso, input) => {
    expect(toDurationInput(iso)).toEqual(input);
  });

  test.each<[DurationInput, string]>([
    [{ amount: 30, unit: 'seconds' }, 'PT30S'],
    [{ amount: 2, unit: 'minutes' }, 'PT2M'],
    [{ amount: 3, unit: 'hours' }, 'PT3H'],
    [{ amount: 1, unit: 'days' }, 'P1D'],
    [{ amount: 0, unit: 'seconds' }, 'PT0S'],
  ])('%p is sent as %s', (input, iso) => {
    expect(toDuration(input)).toBe(iso);
  });

  test('refuses an amount that is negative or not whole', () => {
    expect(() => toDuration({ amount: -1, unit: 'minutes' })).toThrow(RangeError);
    expect(() => toDuration({ amount: 1.5, unit: 'minutes' })).toThrow(RangeError);
    expect(() => toDuration({ amount: NaN, unit: 'minutes' })).toThrow(RangeError);
  });
});

describe('the durations the backend recorded', () => {
  const durations = recordedDurations();

  test('there are some', () => {
    expect(durations).toEqual(expect.arrayContaining(['PT0S', 'PT1H', 'PT72H']));
  });

  test.each(durations)('%s is read, shown, and written back as the same length', (iso) => {
    const seconds = durationToSeconds(iso);

    expect(formatDuration(iso)).toMatch(/^\d/);
    expect(durationToSeconds(toDuration(toDurationInput(iso)))).toBe(seconds);
  });
});

describe('formatTimeLeft', () => {
  const SECOND = 1_000;
  const MINUTE = 60 * SECOND;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  test('days and hours while more than a day is left', () => {
    expect(formatTimeLeft(4 * DAY + 20 * HOUR + 39 * MINUTE)).toBe('4d 20h');
    expect(formatTimeLeft(DAY)).toBe('1d 0h');
  });

  test('hours and minutes within the last day', () => {
    expect(formatTimeLeft(3 * HOUR + 12 * MINUTE + 40 * SECOND)).toBe('3h 12m');
    expect(formatTimeLeft(DAY - 1)).toBe('23h 59m');
  });

  test('minutes and seconds within the last hour', () => {
    expect(formatTimeLeft(12 * MINUTE + 5 * SECOND)).toBe('12m 05s');
    expect(formatTimeLeft(HOUR - 1)).toBe('59m 59s');
  });

  test('a started second is not rounded up', () => {
    expect(formatTimeLeft(1_999)).toBe('0m 01s');
    expect(formatTimeLeft(999)).toBe('0m 00s');
  });

  test.each([0, -1, -5 * 60_000, Number.NaN])('nothing once the time has passed (%p)', (left) => {
    expect(formatTimeLeft(left)).toBe('');
  });
});
