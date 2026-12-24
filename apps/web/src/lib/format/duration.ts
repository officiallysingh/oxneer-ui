/**
 * Durations. The backend sends and takes them as ISO-8601 texts (`PT2M`, `PT30S`, `P1D`): a soft
 * close extension, a clock's tick, a response time, a reminder's lead. A screen shows them in
 * words and edits them as a number with a unit.
 */

export type DurationUnit = 'seconds' | 'minutes' | 'hours' | 'days';

/** A duration as a form holds it. */
export interface DurationInput {
  amount: number;
  unit: DurationUnit;
}

const SECONDS_IN: Record<DurationUnit, number> = {
  seconds: 1,
  minutes: 60,
  hours: 60 * 60,
  days: 24 * 60 * 60,
};

/** From the largest unit to the smallest: the order words are written in. */
const UNITS: DurationUnit[] = ['days', 'hours', 'minutes', 'seconds'];

const SINGULAR: Record<DurationUnit, string> = {
  seconds: 'second',
  minutes: 'minute',
  hours: 'hour',
  days: 'day',
};

const ISO_DURATION = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

/** The length in seconds. Throws for a text that is no duration. */
export function durationToSeconds(iso: string): number {
  const match = ISO_DURATION.exec(iso);
  const [days, hours, minutes, seconds] = match?.slice(1) ?? [];
  const hasNoPart = [days, hours, minutes, seconds].every((part) => part === undefined);
  if (!match || hasNoPart) {
    throw new RangeError(`Not an ISO-8601 duration: "${iso}"`);
  }
  return (
    Number(days ?? 0) * SECONDS_IN.days +
    Number(hours ?? 0) * SECONDS_IN.hours +
    Number(minutes ?? 0) * SECONDS_IN.minutes +
    Number(seconds ?? 0)
  );
}

/**
 * The duration in words: `PT2M` is "2 minutes", `PT90M` "1 hour 30 minutes", `PT72H` "3 days"
 * (the backend writes days as hours), `PT0S` "0 seconds".
 */
export function formatDuration(iso: string): string {
  let rest = durationToSeconds(iso);
  if (rest === 0) return words(0, 'seconds');

  const parts: string[] = [];
  for (const unit of UNITS) {
    const amount = unit === 'seconds' ? rest : Math.floor(rest / SECONDS_IN[unit]);
    if (amount === 0) continue;
    parts.push(words(amount, unit));
    rest -= amount * SECONDS_IN[unit];
  }
  return parts.join(' ');
}

function words(amount: number, unit: DurationUnit): string {
  return `${amount} ${amount === 1 ? SINGULAR[unit] : unit}`;
}

/**
 * The duration as a number and the largest unit that holds it whole, for a form: `PT90M` is
 * 90 minutes, `PT72H` 3 days. Nothing is "0 seconds".
 */
export function toDurationInput(iso: string): DurationInput {
  const seconds = durationToSeconds(iso);
  const unit = UNITS.find((candidate) => seconds > 0 && seconds % SECONDS_IN[candidate] === 0);
  if (!unit) return { amount: seconds, unit: 'seconds' };
  return { amount: seconds / SECONDS_IN[unit], unit };
}

/** The ISO-8601 text of a form's number and unit: 2 minutes is `PT2M`, 1 day `P1D`. */
export function toDuration({ amount, unit }: DurationInput): string {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError(`A duration needs a whole number that is not negative, got ${amount}`);
  }
  switch (unit) {
    case 'days':
      return `P${amount}D`;
    case 'hours':
      return `PT${amount}H`;
    case 'minutes':
      return `PT${amount}M`;
    case 'seconds':
      return `PT${amount}S`;
  }
}

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * The time left until an instant, at the precision a person cares about: "4d 20h", "3h 12m", and
 * seconds only in the last hour ("12m 05s"). Empty once the time has passed.
 */
export function formatTimeLeft(milliseconds: number): string {
  if (!(milliseconds > 0)) return '';
  const days = Math.floor(milliseconds / DAY_MS);
  const hours = Math.floor((milliseconds % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((milliseconds % HOUR_MS) / MINUTE_MS);
  const seconds = Math.floor((milliseconds % MINUTE_MS) / SECOND_MS);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}
