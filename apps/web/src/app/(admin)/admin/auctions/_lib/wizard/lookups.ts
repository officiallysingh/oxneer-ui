/**
 * The model lists that answer objects (currencies, time zones, rounding modes), as the screens
 * show them. The backend types every field as optional, so each is read here once.
 */
import type { CurrencyOption, RoundingModeOption, TimeZoneOption } from '@oxneer/api';

/** A currency an auction can be priced in. */
export interface CurrencyChoice {
  /** The code a request sends: "INR". */
  value: string;
  /** The platform's name for it: "INR – Indian Rupee (₹)". */
  label: string;
  symbol: string;
  /** Decimal places amounts are kept to, set by the currency. */
  decimals: number;
}

export interface TimeZoneChoice {
  /** The zone a request sends: "Asia/Kolkata". */
  value: string;
  label: string;
  /** Its distance from UTC: "+05:30". */
  offset: string;
  /** The deployment's own zone. */
  isDefault: boolean;
}

/** A way to round a calculated amount, with the platform's explanation. */
export interface RoundingChoice {
  value: string;
  label: string;
  summary: string;
  description: string;
  useWhen: string;
  recommended: boolean;
  /** A calculated amount and what it rounds to, at the currency's decimal places. */
  examples: { calculated: string; rounded: string }[];
}

/** An option without the value a request sends cannot be chosen, so it is left out. */
const hasValue = <Option extends { value?: string | null }>(
  option: Option,
): option is Option & { value: string } => Boolean(option.value);

export function currencyChoicesOf(options: CurrencyOption[]): CurrencyChoice[] {
  return options.filter(hasValue).map((option) => ({
    value: option.value,
    label: option.label ?? option.value,
    symbol: option.symbol ?? option.value,
    decimals: option.decimals ?? 2,
  }));
}

export function timeZoneChoicesOf(options: TimeZoneOption[]): TimeZoneChoice[] {
  return options.filter(hasValue).map((option) => ({
    value: option.value,
    label: option.label ?? option.value,
    offset: option.offset ?? '',
    isDefault: option.defaultZone ?? false,
  }));
}

export function roundingChoicesOf(options: RoundingModeOption[]): RoundingChoice[] {
  return options.filter(hasValue).map((option) => ({
    value: option.value,
    label: option.label ?? option.value,
    summary: option.summary ?? '',
    description: option.description ?? '',
    useWhen: option.useWhen ?? '',
    recommended: option.recommended ?? false,
    examples: (option.examples ?? []).map((example) => ({
      calculated: example.calculated ?? '',
      rounded: example.rounded ?? '',
    })),
  }));
}

/**
 * The options with the saved value among them. While a list is not read, or when the saved
 * value is no longer offered, the field still shows what the auction has, by its name.
 */
export function withSaved<Choice extends { value: string; label: string }>(
  choices: Choice[],
  saved: string,
  shownAs: (saved: string) => Choice,
): Choice[] {
  if (!saved || choices.some((choice) => choice.value === saved)) return choices;
  return [shownAs(saved), ...choices];
}
