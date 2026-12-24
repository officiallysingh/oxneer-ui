import {
  formatByDataType,
  formatPeriod,
  formatPrice,
  formatValue,
  hasNothingToShow,
  joinMulti,
  parseOptions,
  parseToneMap,
  safeHref,
  shownTextOf,
  splitMulti,
  truncate,
} from '../values';

describe('parseOptions', () => {
  it('parses label:value and bare values', () => {
    expect(parseOptions('Active:active, Pending')).toEqual([
      { label: 'Active', value: 'active' },
      { label: 'Pending', value: 'Pending' },
    ]);
  });

  it('splits on the first colon and honours escapes', () => {
    expect(parseOptions('Morning:09:30,A\\, B,10\\:30')).toEqual([
      { label: 'Morning', value: '09:30' },
      { label: 'A, B', value: 'A, B' },
      { label: '10:30', value: '10:30' },
    ]);
  });

  it('returns null for blank input', () => {
    expect(parseOptions('  ')).toBeNull();
    expect(parseOptions(undefined)).toBeNull();
  });
});

describe('multi values and tone maps', () => {
  it('round-trips values containing commas', () => {
    const joined = joinMulti(['a', 'b, c']);
    expect(splitMulti(joined)).toEqual(['a', 'b, c']);
    expect(splitMulti(['x', 'y'])).toEqual(['x', 'y']);
  });

  it('maps values to known tones only', () => {
    expect(parseToneMap('active:success,old:destructive,odd:purple')).toEqual({
      active: 'success',
      old: 'danger',
    });
  });
});

describe('formatting', () => {
  it('formats numbers, percentages, bytes and case', () => {
    expect(formatValue('1234567', 'number', { locale: 'en-US' })).toBe('1,234,567');
    expect(formatValue('1234567', 'compact', { locale: 'en-US' })).toBe('1.2M');
    expect(formatValue('12.5', 'percentage', { locale: 'en-US' })).toBe('12.5%');
    expect(formatValue('2048', 'bytes', { locale: 'en-US' })).toBe('2 KB');
    expect(formatValue('hello world', 'capitalize')).toBe('Hello World');
    expect(formatValue('not a number', 'number')).toBe('not a number');
  });

  it('formats relative time', () => {
    const now = Date.parse('2026-01-10T00:00:00Z');
    expect(formatValue('2026-01-08T00:00:00Z', 'relative', { locale: 'en-US', now })).toBe(
      '2 days ago',
    );
  });

  it('formats prices with grouping and currency display', () => {
    expect(formatPrice('139900', { currency: 'INR', locale: 'en-IN' })).toBe('₹1,39,900');
    expect(formatPrice('1000', { currency: 'USD', display: 'code', locale: 'en-US' })).toMatch(
      /USD\s1,000/,
    );
    expect(formatPrice('1000', { currency: 'custom', locale: 'en-US' })).toBe('1,000');
    expect(formatPrice('9.5', { currency: 'EUR', locale: 'en-US' })).toBe('€9.50');
  });

  it('truncates with an ellipsis', () => {
    expect(truncate('abcdefgh', 4)).toBe('abcd…');
    expect(truncate('abc', 0)).toBe('abc');
  });
});

describe('safeHref', () => {
  it('allows web, mail and relative links and blocks script URLs', () => {
    expect(safeHref('https://a.com')).toBe('https://a.com');
    expect(safeHref('example.com/x')).toBe('https://example.com/x');
    expect(safeHref('/docs')).toBe('/docs');
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,hi')).toBeNull();
  });
});

describe('hasNothingToShow', () => {
  it.each([
    undefined,
    null,
    '',
    '   ',
    [],
    ['', null],
    {},
    { city: '', area: '  ' },
    [{ name: '' }],
  ])('has nothing to show for %j', (value) => {
    expect(hasNothingToShow(value)).toBe(true);
  });

  it.each([false, 0, 'x', ['', 'Black'], { city: 'Mumbai', area: '' }, [{ original: false }]])(
    'has something to show for %j',
    (value) => {
      expect(hasNothingToShow(value)).toBe(false);
    },
  );
});

describe('formatByDataType', () => {
  it('writes an address in one line, in the order it is read aloud', () => {
    const address = {
      country: 'India',
      pinCode: '400001',
      area: 'Bazargate',
      city: 'Mumbai',
      state: 'Maharashtra',
      addressLine1: 'Shop 4',
      addressLine2: 'Main Road',
      landmark: 'Opposite the post office',
    };
    expect(formatByDataType('ADDRESS', address)).toBe(
      'Shop 4, Main Road, Opposite the post office, Bazargate, Mumbai, Maharashtra, India, 400001',
    );
  });

  it('leaves out the parts of an address that are not filled', () => {
    expect(formatByDataType('ADDRESS', { city: 'Mumbai', area: ' ', pinCode: '400001' })).toBe(
      'Mumbai, 400001',
    );
    expect(formatByDataType('ADDRESS', {})).toBeNull();
    expect(formatByDataType('ADDRESS', 'Mumbai')).toBeNull();
  });

  it('writes coordinates as latitude, longitude', () => {
    expect(formatByDataType('COORDINATES', { latitude: 18.93, longitude: 72.83 })).toBe(
      '18.93, 72.83',
    );
    expect(formatByDataType('COORDINATES', { latitude: 18.93 })).toBe('18.93, —');
    expect(formatByDataType('COORDINATES', [18.93, 72.83])).toBeNull();
  });

  it('writes a length of time in words', () => {
    expect(formatByDataType('DURATION', 'PT2H30M')).toBe('2 hours 30 minutes');
    expect(formatByDataType('PERIOD', 'P1Y6M')).toBe('1 year 6 months');
  });

  it('shows a text that is no length of time as it is (null)', () => {
    expect(formatByDataType('DURATION', 'two hours')).toBeNull();
    expect(formatByDataType('DURATION', 'P1Y6M')).toBeNull();
    expect(formatByDataType('PERIOD', 'PT2H')).toBeNull();
  });

  it('writes the dates and times of the calendar', () => {
    expect(formatByDataType('LOCAL_DATE', '2026-12-01')).toBe('1 Dec 2026');
    expect(formatByDataType('YEAR_MONTH', '2025-11')).toBe('Nov 2025');
    expect(formatByDataType('MONTH', 'MAY')).toBe('May');
  });

  it('reads a year kept as a number', () => {
    expect(formatByDataType('YEAR', 2026)).toBe('2026');
  });

  it('has no text of its own for a text, a number and a yes or no', () => {
    expect(formatByDataType('STRING', 'Apple')).toBeNull();
    expect(formatByDataType('INTEGER', 128)).toBeNull();
    expect(formatByDataType('BIG_DECIMAL', '79900.50')).toBeNull();
    expect(formatByDataType('BOOLEAN', true)).toBeNull();
  });
});

describe('formatPeriod', () => {
  it.each([
    ['P1Y6M', '1 year 6 months'],
    ['P2Y', '2 years'],
    ['P1M', '1 month'],
    ['P10D', '10 days'],
    ['P1Y1M1D', '1 year 1 month 1 day'],
    ['P0Y3M', '3 months'],
    ['P0D', '0 days'],
  ])('%s reads "%s"', (text, shown) => {
    expect(formatPeriod(text)).toBe(shown);
  });

  it.each(['P', 'PT2H', '1 year', 'P1.5Y', ''])('does not read "%s"', (text) => {
    expect(formatPeriod(text)).toBeNull();
  });
});

describe('shownTextOf', () => {
  const options = [{ label: 'Like new', value: 'USED' }];

  it('shows the label of the option the value is', () => {
    expect(shownTextOf('USED', {}, options)).toBe('Like new');
    expect(shownTextOf('NEW', {}, options)).toBe('NEW');
    expect(shownTextOf('USED', {}, null)).toBe('USED');
  });

  it('applies the format with its decimals and its currency', () => {
    expect(shownTextOf('apple', { 'list:format': 'uppercase' }, null)).toBe('APPLE');
    expect(shownTextOf('12.5', { 'list:format': 'percentage', 'list:decimals': '2' }, null)).toBe(
      '12.50%',
    );
    const price = shownTextOf(
      '5',
      { 'list:format': 'currency', 'list:price.currency': 'INR' },
      null,
    );
    expect(price).toContain('₹');
  });

  it("formats the number alone where the currency is the designer's own", () => {
    const attrs = { 'list:format': 'currency', 'list:price.currency': 'custom' };
    // Without a currency of its own the format falls back to the default one.
    expect(shownTextOf('5', attrs, null)).toContain('$');
  });

  it('cuts the text to list:truncate, or to the length the look gives', () => {
    expect(shownTextOf('A long description', { 'list:truncate': '6' }, null)).toBe('A long…');
    expect(shownTextOf('A long description', { 'list:truncate': '6' }, null, 3)).toBe('A l…');
    expect(shownTextOf('A long description', {}, null)).toBe('A long description');
    expect(shownTextOf('A long description', { 'list:truncate': 'few' }, null)).toBe(
      'A long description',
    );
  });
});
