/**
 * Money, as every screen shows it. An auction has one currency and one rounding mode
 * (`settings.currency`, `settings.roundingMode`); an amount is a number in the currency's major
 * unit (`7000.00`), never in paise or cents.
 */

/** The rounding modes an auction can have (`GET /auctions/model/monetary-rounding-modes`). */
export const ROUNDING_MODES = ['HALF_UP', 'HALF_EVEN', 'UP', 'DOWN'] as const;
export type RoundingMode = (typeof ROUNDING_MODES)[number];

/** `settings.roundingMode` is a plain string on the wire; this tells whether the screens know it. */
export function isRoundingMode(mode: string): mode is RoundingMode {
  return (ROUNDING_MODES as readonly string[]).includes(mode);
}

/** Rupees are grouped the Indian way (₹5,00,000.00); every other currency in thousands. */
const LOCALE_OF_CURRENCY: Record<string, string> = { INR: 'en-IN' };
const DEFAULT_LOCALE = 'en-US';
const DEFAULT_DECIMALS = 2;

const formatters = new Map<string, Intl.NumberFormat>();

function formatterOf(currency: string): Intl.NumberFormat {
  const known = formatters.get(currency);
  if (known) return known;

  const formatter = new Intl.NumberFormat(LOCALE_OF_CURRENCY[currency] ?? DEFAULT_LOCALE, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
  });
  formatters.set(currency, formatter);
  return formatter;
}

/** The amount with the currency's symbol, digit grouping and all its decimals: `₹10,300.00`. */
export function formatMoney(amount: number, currency: string): string {
  return formatterOf(currency).format(amount);
}

/** How many decimals the currency has: 2 for INR and USD. An input takes no more than these. */
export function currencyDecimals(currency: string): number {
  return formatterOf(currency).resolvedOptions().maximumFractionDigits ?? DEFAULT_DECIMALS;
}

/** The symbol alone, for the prefix of an input: `₹`, `$`. */
export function currencySymbol(currency: string): string {
  const parts = formatterOf(currency).formatToParts(0);
  return parts.find((part) => part.type === 'currency')?.value ?? currency;
}

/**
 * Whether the amount has no more decimals than the currency allows. The backend refuses a price
 * that has more (`offer-price-too-precise`), so an input checks before it sends.
 */
export function fitsCurrency(amount: number | string, currency: string): boolean {
  const decimal = toDecimal(amount);
  if (!decimal) return false;
  return withoutTrailingZeros(decimal.fraction).length <= currencyDecimals(currency);
}

/**
 * The amount rounded to the currency's decimals the way the auction rounds: what the backend
 * will make of a price the screen works out itself (an increment in percent, a share).
 * The digits are rounded as written, so 1.005 is half-way, whatever a float makes of it.
 */
export function roundMoney(amount: number, currency: string, mode: RoundingMode): number {
  const decimal = toDecimal(amount);
  if (!decimal) return amount;

  const decimals = currencyDecimals(currency);
  const kept = decimal.whole + decimal.fraction.slice(0, decimals).padEnd(decimals, '0');
  const dropped = decimal.fraction.slice(decimals);
  const lastKeptIsOdd = Number(kept.slice(-1)) % 2 === 1;
  const minorUnits = Number(kept) + (roundsAwayFromZero(dropped, lastKeptIsOdd, mode) ? 1 : 0);

  return Number(`${decimal.negative ? '-' : ''}${minorUnits}e-${decimals}`);
}

function roundsAwayFromZero(dropped: string, lastKeptIsOdd: boolean, mode: RoundingMode): boolean {
  if (withoutTrailingZeros(dropped) === '') return false;

  const half = '5';
  const first = dropped.charAt(0);
  const isExactlyHalf = first === half && withoutTrailingZeros(dropped.slice(1)) === '';

  switch (mode) {
    case 'UP':
      return true;
    case 'DOWN':
      return false;
    case 'HALF_UP':
      return first >= half;
    case 'HALF_EVEN':
      return isExactlyHalf ? lastKeptIsOdd : first >= half;
  }
}

interface Decimal {
  negative: boolean;
  /** The digits before the point. */
  whole: string;
  /** The digits after the point, as written. */
  fraction: string;
}

const PLAIN_DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/** The digits of a number as a person writes it; null for what is no plain number (empty, 1e21, NaN). */
function toDecimal(amount: number | string): Decimal | null {
  const text = typeof amount === 'number' ? plainText(amount) : amount.trim();
  const match = PLAIN_DECIMAL.exec(text);
  if (!match) return null;
  return { negative: match[1] === '-', whole: match[2] ?? '0', fraction: match[3] ?? '' };
}

/** A small number prints as `1e-7`; twenty decimals are more than any currency has. */
function plainText(amount: number): string {
  const text = String(amount);
  return text.includes('e-') ? amount.toFixed(20) : text;
}

function withoutTrailingZeros(digits: string): string {
  return digits.replace(/0+$/, '');
}
