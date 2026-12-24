import type { Auction, Schemas } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  currencyDecimals,
  currencySymbol,
  fitsCurrency,
  formatMoney,
  isRoundingMode,
  ROUNDING_MODES,
  roundMoney,
  type RoundingMode,
} from '../money';

describe('formatMoney', () => {
  test('shows rupees with the symbol, Indian grouping and both decimals', () => {
    expect(formatMoney(10300, 'INR')).toBe('₹10,300.00');
    expect(formatMoney(500000, 'INR')).toBe('₹5,00,000.00');
    expect(formatMoney(0.5, 'INR')).toBe('₹0.50');
  });

  test('shows dollars grouped in thousands', () => {
    expect(formatMoney(1250000.5, 'USD')).toBe('$1,250,000.50');
  });

  test('keeps the sign of an amount below zero', () => {
    expect(formatMoney(-250, 'INR')).toBe('-₹250.00');
  });

  test('shows the opening price of a recorded auction in the auction’s currency', () => {
    const auction = recordedAnswer('066-auction-LIVE.json').body as Auction;

    const price = formatMoney(auction.unit?.openingPrice ?? NaN, auction.settings.currency);

    expect(price).toBe('₹10,000.00');
  });
});

describe('what the backend says of its currencies', () => {
  const currencies = recordedAnswer('192-model-currencies.json')
    .body as Schemas['CurrencyOption'][];

  test.each(currencies)('$value has the decimals and the symbol the backend names', (currency) => {
    expect(currencyDecimals(currency.value ?? '')).toBe(currency.decimals);
    expect(currencySymbol(currency.value ?? '')).toBe(currency.symbol);
  });

  test('a currency without decimals has none', () => {
    expect(currencyDecimals('JPY')).toBe(0);
  });
});

describe('fitsCurrency', () => {
  test.each([
    [7000, true],
    [7000.5, true],
    ['7000.50', true],
    ['7000.500', true],
    [7000.505, false],
    ['0.001', false],
    ['', false],
    ['seven', false],
  ])('%p in rupees: %p', (amount, fits) => {
    expect(fitsCurrency(amount, 'INR')).toBe(fits);
  });

  test('a currency without decimals takes whole amounts only', () => {
    expect(fitsCurrency(100, 'JPY')).toBe(true);
    expect(fitsCurrency(100.5, 'JPY')).toBe(false);
  });
});

describe('roundMoney', () => {
  const modes = recordedAnswer('191-model-rounding-modes.json')
    .body as Schemas['RoundingModeOption'][];
  const examples = modes.flatMap((mode) =>
    (mode.examples ?? []).map((example) => ({
      mode: mode.value as RoundingMode,
      calculated: Number(example.calculated),
      rounded: Number(example.rounded),
    })),
  );

  test('the modes the screens know are the ones the backend offers', () => {
    expect(modes.map((mode) => mode.value).sort()).toEqual([...ROUNDING_MODES].sort());
  });

  test('a recorded auction rounds in a mode the screens know', () => {
    const auction = recordedAnswer('066-auction-LIVE.json').body as Auction;

    expect(isRoundingMode(auction.settings.roundingMode)).toBe(true);
    expect(isRoundingMode('HALF_DOWN')).toBe(false);
  });

  test.each(examples)(
    '$mode rounds $calculated to $rounded, as the backend does',
    ({ mode, calculated, rounded }) => {
      expect(roundMoney(calculated, 'INR', mode)).toBe(rounded);
    },
  );

  test('rounds the digits as written, where a float would not be half-way', () => {
    // 1.005 is stored as 1.00499999999999989…; multiplying by 100 and rounding gives 1.
    expect(roundMoney(1.005, 'INR', 'HALF_UP')).toBe(1.01);
    expect(roundMoney(1.005, 'INR', 'HALF_EVEN')).toBe(1);
    expect(roundMoney(1.015, 'INR', 'HALF_EVEN')).toBe(1.02);
  });

  test('HALF_EVEN rounds up past the half', () => {
    expect(roundMoney(1.0051, 'INR', 'HALF_EVEN')).toBe(1.01);
  });

  test('rounds an amount below zero away from zero or towards it, like the one above', () => {
    expect(roundMoney(-1.005, 'INR', 'HALF_UP')).toBe(-1.01);
    expect(roundMoney(-1.001, 'INR', 'UP')).toBe(-1.01);
    expect(roundMoney(-1.009, 'INR', 'DOWN')).toBe(-1);
  });

  test('leaves an amount that already fits', () => {
    expect(roundMoney(10300.5, 'INR', 'UP')).toBe(10300.5);
    expect(roundMoney(7000, 'INR', 'DOWN')).toBe(7000);
  });

  test('carries over into the whole part', () => {
    expect(roundMoney(9.999, 'INR', 'HALF_UP')).toBe(10);
  });

  test('rounds a very small amount', () => {
    expect(roundMoney(0.0000001, 'INR', 'UP')).toBe(0.01);
    expect(roundMoney(0.0000001, 'INR', 'HALF_UP')).toBe(0);
  });

  test('rounds to whole units in a currency without decimals', () => {
    expect(roundMoney(1234.5, 'JPY', 'HALF_UP')).toBe(1235);
    expect(roundMoney(1234.5, 'JPY', 'HALF_EVEN')).toBe(1234);
  });
});
