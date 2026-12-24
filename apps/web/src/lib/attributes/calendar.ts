/**
 * A date or a time of a property as it reads: `2026-12-01` is "1 Dec 2026". These are dates and
 * times of the calendar (the day something was bought, an opening hour), kept as the text the
 * backend reads them from. Nothing is converted to a time zone, so the text is the same on the
 * server and on every device. An auction's times are instants and go through `lib/format/time`.
 */
import type { DataTypeName } from '@oxneer/api';

import type { AttrOption } from './values';

const MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;
const DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

/** The values a `MONTH` and a `DAY_OF_WEEK` property take, with their names. */
export const MONTH_OPTIONS: AttrOption[] = MONTHS.map(optionOf);
export const DAY_OPTIONS: AttrOption[] = DAYS.map(optionOf);

function optionOf(name: string): AttrOption {
  return { value: name, label: name.charAt(0) + name.slice(1).toLowerCase() };
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const YEAR_MONTH = /^(\d{4})-(\d{2})$/;
const YEAR = /^\d{4}$/;
// The fraction of a second is read and not shown.
const TIME = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const WITH_OFFSET = /^(.*?)(Z|[+-]\d{2}:\d{2})$/;

/** The text of a calendar value. Null for a text that is none, and for every other data type. */
export function formatCalendar(dataType: DataTypeName, text: string): string | null {
  switch (dataType) {
    case 'LOCAL_DATE':
      return dateOf(text);
    case 'LOCAL_TIME':
      return timeOf(text);
    case 'LOCAL_DATE_TIME':
      return dateAndTimeOf(text);
    case 'OFFSET_DATE_TIME':
      return withOffset(text, dateAndTimeOf);
    case 'OFFSET_TIME':
      return withOffset(text, timeOf);
    case 'YEAR':
      return YEAR.test(text) ? text : null;
    case 'YEAR_MONTH':
      return yearAndMonthOf(text);
    case 'MONTH':
      return labelIn(MONTH_OPTIONS, text);
    case 'DAY_OF_WEEK':
      return labelIn(DAY_OPTIONS, text);
    default:
      return null;
  }
}

function shortMonthOf(month: string): string | null {
  const option = MONTH_OPTIONS[Number(month) - 1];
  return option ? option.label.slice(0, 3) : null;
}

function dateOf(text: string): string | null {
  const [, year, month, day] = DATE.exec(text) ?? [];
  const monthName = month === undefined ? null : shortMonthOf(month);
  if (!monthName || Number(day) < 1 || Number(day) > 31) return null;
  return `${Number(day)} ${monthName} ${year}`;
}

function yearAndMonthOf(text: string): string | null {
  const [, year, month] = YEAR_MONTH.exec(text) ?? [];
  const monthName = month === undefined ? null : shortMonthOf(month);
  return monthName ? `${monthName} ${year}` : null;
}

function timeOf(text: string): string | null {
  const [, hours, minutes, seconds] = TIME.exec(text) ?? [];
  if (hours === undefined || Number(hours) > 23 || Number(minutes) > 59) return null;
  if (Number(seconds ?? 0) > 59) return null;

  const hourOfTwelve = Number(hours) % 12 === 0 ? 12 : Number(hours) % 12;
  const shownSeconds = seconds && seconds !== '00' ? `:${seconds}` : '';
  return `${hourOfTwelve}:${minutes}${shownSeconds} ${Number(hours) < 12 ? 'AM' : 'PM'}`;
}

function dateAndTimeOf(text: string): string | null {
  const [datePart, timePart, ...more] = text.split('T');
  if (datePart === undefined || timePart === undefined || more.length > 0) return null;
  const date = dateOf(datePart);
  const time = timeOf(timePart);
  return date && time ? `${date}, ${time}` : null;
}

/** A value written with its offset keeps it: the clock is shown as written, the offset beside it. */
function withOffset(text: string, read: (text: string) => string | null): string | null {
  const [, written, offset] = WITH_OFFSET.exec(text) ?? [];
  if (written === undefined || offset === undefined) return null;
  const shown = read(written);
  return shown ? `${shown} (${offset === 'Z' ? 'UTC' : offset})` : null;
}

function labelIn(options: AttrOption[], value: string): string | null {
  return options.find((option) => option.value === value)?.label ?? null;
}
