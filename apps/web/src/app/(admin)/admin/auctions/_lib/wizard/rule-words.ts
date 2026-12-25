/**
 * Times and amounts as the offer rules write and say them: the length of a rule, the tick of a
 * clock, a response time, an amount in the auction's currency.
 */

/** An ISO-8601 time of hours, minutes and seconds in seconds; 0 for anything else. */
export function secondsOf(duration: string): number {
  const parts = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!parts) return 0;
  return Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0);
}

const NO_TIME = 'PT0S';

/** A length as the backend takes it: "PT1H30M" of 1 hour and 30 minutes. */
export function durationOf(hours: string, minutes: string): string {
  const wholeHours = parseInt(hours, 10) || 0;
  const wholeMinutes = parseInt(minutes, 10) || 0;
  if (wholeHours === 0 && wholeMinutes === 0) return NO_TIME;
  return `PT${wholeHours ? `${wholeHours}H` : ''}${wholeMinutes ? `${wholeMinutes}M` : ''}`;
}

/** A short time as the backend takes it: "PT1M30S" of 1 minute and 30 seconds. */
export function shortTimeOf(minutes: string, seconds: string): string {
  const wholeMinutes = parseInt(minutes, 10) || 0;
  const wholeSeconds = parseInt(seconds, 10) || 0;
  if (wholeMinutes === 0 && wholeSeconds === 0) return NO_TIME;
  return `PT${wholeMinutes ? `${wholeMinutes}M` : ''}${wholeSeconds ? `${wholeSeconds}S` : ''}`;
}

// Nine digits at most: a longer number is no count or time the backend takes.
const WHOLE_NUMBER = /^\d{1,9}$/;

/** A typed whole number, or null for anything else: "2.5", "-1", nothing. */
export const wholeNumberOf = (text: string): number | null =>
  WHOLE_NUMBER.test(text.trim()) ? Number(text.trim()) : null;

const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

/** A time in words: "1 hour 30 minutes", "1 minute 30 seconds", "15 seconds". */
export function timeWords(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const words = [
    hours ? counted(hours, 'hour') : '',
    minutes ? counted(minutes, 'minute') : '',
    rest ? counted(rest, 'second') : '',
  ].filter(Boolean);
  return words.length > 0 ? words.join(' ') : counted(0, 'minute');
}

/** A length in words: "1 hour 30 minutes". */
export function lengthWords(minutes: number): string {
  return timeWords(minutes * 60);
}

/** "₹1,000", and "AED 1,000" for a currency that is written by its code. */
export function amountWith(symbol: string, amount: string | number): string {
  const gap = /^[A-Za-z]+$/.test(symbol) ? ' ' : '';
  return `${symbol}${gap}${Number(amount || 0).toLocaleString('en-IN')}`;
}
