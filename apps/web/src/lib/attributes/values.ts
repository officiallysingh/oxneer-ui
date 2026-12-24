import type { DataTypeName } from '@oxneer/api';

import { formatDuration } from '@/lib/format';

import { formatCalendar } from './calendar';

/**
 * Pure helpers of the attribute protocol's values: the options and lists a designer writes into
 * an attribute, and how a stored value reads on a page (`list:format`, a price, a data type).
 */

export interface AttrOption {
  label: string;
  value: string;
}

export type AttrTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'muted';

const TONES: AttrTone[] = ['primary', 'success', 'warning', 'danger', 'info', 'muted'];

/**
 * There is nothing to show for the value: none, a text of spaces, a list without an entry that
 * has something, a map (a group, an address) without a part that has. A `false` and a `0` are values.
 */
export function hasNothingToShow(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.every(hasNothingToShow);
  if (typeof value === 'object') return Object.values(value).every(hasNothingToShow);
  return false;
}

/** Split on `sep` unless it is escaped with a backslash; unescapes `\,` and `\:`. */
function splitEscaped(raw: string, sep: string, limit = Infinity): string[] {
  const parts: string[] = [];
  let cur = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (ch === '\\' && i + 1 < raw.length) {
      cur += raw[i + 1];
      i++;
    } else if (ch === sep && parts.length < limit - 1) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts;
}

/** Splits on unescaped commas but leaves escapes in place for a second pass. */
function splitTopLevel(raw: string): string[] {
  const parts: string[] = [];
  let cur = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (ch === '\\' && i + 1 < raw.length) {
      cur += ch + raw[i + 1];
      i++;
    } else if (ch === ',') {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  parts.push(cur);
  return parts;
}

/** `style:options`: "Label:value,Label:value" or "value,value". The first unescaped colon splits. */
export function parseOptions(raw: string | undefined): AttrOption[] | null {
  if (!raw || !raw.trim()) return null;
  const opts = splitTopLevel(raw)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [label, value] = splitEscaped(entry, ':', 2).map((s) => s.trim());
      return { label: label ?? '', value: value !== undefined && value !== '' ? value : label! };
    });
  return opts.length ? opts : null;
}

export function optionLabel(value: string, options: AttrOption[] | null): string {
  return options?.find((o) => o.value === value)?.label ?? value;
}

/** Comma-separated list (color options, tag values). */
export function parseList(raw: string | undefined): string[] {
  if (!raw) return [];
  return splitEscaped(raw, ',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Multi-value fields are stored comma-separated; arrays are accepted too. */
export function splitMulti(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (value === undefined || value === null) return [];
  return parseList(String(value));
}

export function joinMulti(values: string[]): string {
  return values.map((v) => v.replace(/,/g, '\\,')).join(',');
}

/** `list:badge.color-map`: "active:success,pending:warning". Unknown tones are skipped. */
export function parseToneMap(raw: string | undefined): Record<string, AttrTone> {
  const out: Record<string, AttrTone> = {};
  for (const opt of parseOptions(raw) ?? []) {
    const tone = opt.value === 'destructive' ? 'danger' : opt.value;
    if ((TONES as string[]).includes(tone)) out[opt.label] = tone as AttrTone;
  }
  return out;
}

// ── Display formatting ───────────────────────────────────────────────────────

export interface FormatOptions {
  decimals?: number;
  currency?: string;
  locale?: string;
  /** Reference time for `relative` (tests). */
  now?: number;
}

function toNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function digits(decimals: number | undefined) {
  return decimals === undefined
    ? {}
    : { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
}

function validDate(raw: string): Date | null {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

export function formatRelative(date: Date, now: number, locale?: string): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diffSec = Math.round((date.getTime() - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, sec] of steps) {
    if (Math.abs(diffSec) >= sec) return rtf.format(Math.round(diffSec / sec), unit);
  }
  return rtf.format(diffSec, 'second');
}

/** Applies `list:format`. Values that don't parse for the format are returned unchanged. */
export function formatValue(raw: string, format: string | undefined, opts: FormatOptions = {}) {
  if (!format || format === 'raw') return raw;
  const { locale, decimals } = opts;

  switch (format) {
    case 'uppercase':
      return raw.toUpperCase();
    case 'lowercase':
      return raw.toLowerCase();
    case 'capitalize':
      return raw.replace(
        /(^|[\s_-])(\p{L})/gu,
        (_m, sep: string, ch: string) => sep + ch.toUpperCase(),
      );
    case 'date':
    case 'datetime':
    case 'time':
    case 'relative': {
      const d = validDate(raw);
      if (!d) return raw;
      if (format === 'date') return d.toLocaleDateString(locale);
      if (format === 'time') return d.toLocaleTimeString(locale, { timeStyle: 'short' });
      if (format === 'datetime')
        return d.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
      return formatRelative(d, opts.now ?? Date.now(), locale);
    }
  }

  const n = toNumber(raw);
  if (n === null) return raw;
  switch (format) {
    case 'number':
      return n.toLocaleString(locale, digits(decimals));
    case 'compact':
      return new Intl.NumberFormat(locale, {
        notation: 'compact',
        maximumFractionDigits: decimals ?? 1,
      }).format(n);
    case 'percentage':
      return `${n.toLocaleString(locale, digits(decimals))}%`;
    case 'currency':
      return formatPrice(raw, { currency: opts.currency ?? 'USD', decimals, locale });
    case 'bytes': {
      let v = n;
      let i = 0;
      while (Math.abs(v) >= 1024 && i < BYTE_UNITS.length - 1) {
        v /= 1024;
        i++;
      }
      return `${v.toLocaleString(locale, { maximumFractionDigits: decimals ?? (i ? 1 : 0) })} ${BYTE_UNITS[i]}`;
    }
  }
  return raw;
}

export interface PriceOptions {
  currency?: string;
  display?: 'symbol' | 'code' | 'name' | string;
  decimals?: number;
  locale?: string;
}

/** `list:display=price`. `custom` (or an unknown code) formats the number only. */
export function formatPrice(raw: string, opts: PriceOptions = {}): string {
  const n = toNumber(raw);
  if (n === null) return raw;
  const currency = opts.currency ?? 'USD';
  const fraction = opts.decimals ?? (Number.isInteger(n) ? 0 : 2);
  const numberOnly = () =>
    n.toLocaleString(opts.locale, {
      minimumFractionDigits: fraction,
      maximumFractionDigits: fraction,
    });
  if (currency === 'custom') return numberOnly();
  try {
    return new Intl.NumberFormat(opts.locale, {
      style: 'currency',
      currency,
      currencyDisplay: opts.display === 'code' || opts.display === 'name' ? opts.display : 'symbol',
      minimumFractionDigits: fraction,
      maximumFractionDigits: fraction,
    }).format(n);
  } catch {
    return `${numberOnly()} ${currency}`;
  }
}

/**
 * A value's text as a page shows it: the label of its option, then `list:format`, then cut to
 * `list:truncate` characters (or to `max`, where the look has a length of its own).
 */
export function shownTextOf(
  raw: string,
  attrs: Readonly<Record<string, string>>,
  options: AttrOption[] | null,
  max: number | undefined = toNumber(attrs['list:truncate'] ?? '') ?? undefined,
): string {
  const currency = attrs['list:price.currency'];
  const formatted = formatValue(optionLabel(raw, options), attrs['list:format'], {
    decimals: toNumber(attrs['list:decimals'] ?? '') ?? undefined,
    currency: currency === 'custom' ? undefined : currency,
  });
  return truncate(formatted, max);
}

export function truncate(value: string, max: number | undefined): string {
  if (!max || max <= 0 || value.length <= max) return value;
  return `${value.slice(0, max).trimEnd()}…`;
}

/** Only http(s), mailto, tel and relative URLs are rendered as links (blocks `javascript:`). */
export function safeHref(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^[/#?]/.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  // bare domain such as "example.com/page"
  return /^[\w-]+(\.[\w-]+)+/.test(v) ? `https://${v}` : null;
}

export function parseDuration(val: string): { hours: number; minutes: number; seconds: number } {
  const m = val.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/);
  if (!m) return { hours: 0, minutes: 0, seconds: 0 };
  return {
    hours: m[1] ? Number(m[1]) : 0,
    minutes: m[2] ? Number(m[2]) : 0,
    seconds: m[3] ? Math.floor(Number(m[3])) : 0,
  };
}

export function parsePeriod(val: string): { years: number; months: number; days: number } {
  const m = val.match(/^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/);
  if (!m) return { years: 0, months: 0, days: 0 };
  return {
    years: m[1] ? Number(m[1]) : 0,
    months: m[2] ? Number(m[2]) : 0,
    days: m[3] ? Number(m[3]) : 0,
  };
}

const ADDRESS_PARTS = [
  'addressLine1',
  'addressLine2',
  'landmark',
  'area',
  'city',
  'state',
  'country',
  'pinCode',
] as const;

/**
 * How a value of a data type reads where no attribute says otherwise: an address in one line,
 * coordinates, a length of time in words, a date. Null when the data type has no text of its own
 * (a text, a number) or the value is not what the data type holds.
 */
export function formatByDataType(dataType: DataTypeName, value: unknown): string | null {
  if (dataType === 'COORDINATES') return isMap(value) ? coordinatesOf(value) : null;
  if (dataType === 'ADDRESS') return isMap(value) ? addressOf(value) : null;
  if (typeof value === 'number') return formatCalendar(dataType, String(value));
  if (typeof value !== 'string') return null;
  if (dataType === 'DURATION') return durationOf(value);
  if (dataType === 'PERIOD') return formatPeriod(value);
  return formatCalendar(dataType, value);
}

function isMap(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function coordinatesOf(value: Record<string, unknown>): string {
  return `${value['latitude'] ?? '—'}, ${value['longitude'] ?? '—'}`;
}

function addressOf(value: Record<string, unknown>): string | null {
  const parts = ADDRESS_PARTS.map((part) => value[part]).filter(
    (part) => typeof part === 'string' && part.trim() !== '',
  );
  return parts.join(', ') || null;
}

function durationOf(text: string): string | null {
  try {
    return formatDuration(text);
  } catch {
    // `formatDuration` refuses a text that is no duration; such a value is shown as it is.
    return null;
  }
}

const PERIOD = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/;

/** A period of the calendar in words: `P1Y6M` is "1 year 6 months". Null for any other text. */
export function formatPeriod(text: string): string | null {
  const [whole, years, months, days] = PERIOD.exec(text) ?? [];
  if (whole === undefined || whole === 'P') return null;
  const parts = [wordsOf(years, 'year'), wordsOf(months, 'month'), wordsOf(days, 'day')];
  return parts.filter((part) => part !== null).join(' ') || '0 days';
}

function wordsOf(amount: string | undefined, unit: string): string | null {
  if (amount === undefined || Number(amount) === 0) return null;
  return `${Number(amount)} ${Number(amount) === 1 ? unit : `${unit}s`}`;
}
