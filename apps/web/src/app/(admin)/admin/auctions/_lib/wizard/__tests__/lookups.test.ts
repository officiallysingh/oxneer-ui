import { currencyChoicesOf, roundingChoicesOf, timeZoneChoicesOf, withSaved } from '../lookups';

describe('the model lists that answer objects', () => {
  test('a currency as the backend answers it', () => {
    expect(
      currencyChoicesOf([
        { value: 'INR', label: 'INR – Indian Rupee (₹)', symbol: '₹', decimals: 2 },
      ]),
    ).toEqual([{ value: 'INR', label: 'INR – Indian Rupee (₹)', symbol: '₹', decimals: 2 }]);
  });

  test('a currency without a symbol or a name is shown by its code', () => {
    expect(currencyChoicesOf([{ value: 'JPY', decimals: 0 }])).toEqual([
      { value: 'JPY', label: 'JPY', symbol: 'JPY', decimals: 0 },
    ]);
  });

  test('an option without the value to send is left out', () => {
    expect(currencyChoicesOf([{ label: 'Nameless' }, { value: null }])).toEqual([]);
    expect(timeZoneChoicesOf([{ label: 'Nowhere' }])).toEqual([]);
    expect(roundingChoicesOf([{ label: 'Somehow' }])).toEqual([]);
  });

  test('a time zone with its offset, and which is the deployment’s', () => {
    expect(
      timeZoneChoicesOf([
        { value: 'UTC', label: 'Coordinated Universal Time', offset: '+00:00', defaultZone: false },
        {
          value: 'Asia/Kolkata',
          label: 'India Standard Time – Kolkata',
          offset: '+05:30',
          defaultZone: true,
        },
      ]),
    ).toEqual([
      { value: 'UTC', label: 'Coordinated Universal Time', offset: '+00:00', isDefault: false },
      {
        value: 'Asia/Kolkata',
        label: 'India Standard Time – Kolkata',
        offset: '+05:30',
        isDefault: true,
      },
    ]);
  });

  test('a rounding mode with what the backend left out read as empty', () => {
    expect(roundingChoicesOf([{ value: 'UP', label: 'Always up' }])).toEqual([
      {
        value: 'UP',
        label: 'Always up',
        summary: '',
        description: '',
        useWhen: '',
        recommended: false,
        examples: [],
      },
    ]);
  });
});

describe('the saved value among the options', () => {
  const byName = (value: string) => ({ value, label: value });
  const offered = [byName('INR'), byName('USD')];

  test('offered: the options as they are', () => {
    expect(withSaved(offered, 'USD', byName)).toBe(offered);
  });

  test('the list is not read yet: the field shows what the auction has', () => {
    expect(withSaved([], 'INR', byName)).toEqual([byName('INR')]);
  });

  test('no longer offered: still shown, first', () => {
    expect(withSaved(offered, 'EUR', byName).map((choice) => choice.value)).toEqual([
      'EUR',
      'INR',
      'USD',
    ]);
  });

  test('nothing saved: nothing added', () => {
    expect(withSaved(offered, '', byName)).toBe(offered);
  });
});
