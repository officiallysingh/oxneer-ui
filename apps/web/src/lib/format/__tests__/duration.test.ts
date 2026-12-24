import { recordedAnswer, recordedAnswerFiles } from '@oxneer/api/testing';

import {
  durationToSeconds,
  formatDuration,
  toDuration,
  toDurationInput,
  type DurationInput,
} from '../duration';

/** Every text in the recorded answers that is written as a duration. */
function recordedDurations(): string[] {
  const found = new Set<string>();
  const collect = (value: unknown): void => {
    if (typeof value === 'string' && /^P[T\d]/.test(value)) found.add(value);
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
