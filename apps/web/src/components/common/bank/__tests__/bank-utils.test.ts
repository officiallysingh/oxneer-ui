import {
  accountLabel,
  asIfscCode,
  bankShortName,
  findBankByIfsc,
  hasCheque,
  isValidAccountNo,
  isValidIfsc,
  maskAccountNo,
  sortAccounts,
} from '../bank-utils';

const HDFC = { id: 'bank-hdfc', name: 'HDFC Bank', ifscPrefix: 'HDFC' };
const AU = { id: 'bank-au', name: 'AU Small Finance Bank', ifscPrefix: 'AUBL' };
const KOTAK = { id: 'bank-kotak', name: 'Kotak Mahindra Bank', ifscPrefix: 'KKBK' };

describe('what is shown of an account', () => {
  test('only the last four digits of its number', () => {
    expect(maskAccountNo('501002003004')).toBe('•••• 3004');
    expect(accountLabel({ bank: HDFC, accountNo: '501002003004' })).toBe('HDFC Bank •••• 3004');
  });

  test('a short name for the bank’s tile', () => {
    expect(bankShortName(HDFC)).toBe('HDFC');
    expect(bankShortName(KOTAK)).toBe('KOTAK');
    // A longer first word gives way to the bank's IFSC prefix.
    expect(bankShortName({ name: 'Airtel Payments Bank', ifscPrefix: 'AIRP' })).toBe('AIRP');
    expect(bankShortName(undefined)).toBe('?');
  });

  test('the primary account first, then by the bank’s name', () => {
    const sorted = sortAccounts([
      { bank: KOTAK, primary: false },
      { bank: HDFC, primary: true },
      { bank: AU, primary: false },
    ]);

    expect(sorted.map((account) => account.bank.name)).toEqual([
      'HDFC Bank',
      'AU Small Finance Bank',
      'Kotak Mahindra Bank',
    ]);
  });
});

describe('the IFSC code', () => {
  test('is written in capitals and digits, 11 at most', () => {
    expect(asIfscCode('hdfc-0001 234xyz')).toBe('HDFC0001234');
  });

  test('names its bank by its first four letters', () => {
    expect(findBankByIfsc([HDFC, AU], 'aubl0123456')).toBe(AU);
    expect(findBankByIfsc([HDFC, AU], 'AUB')).toBeUndefined();
    expect(findBankByIfsc([HDFC, AU], 'ZZZZ0123456')).toBeUndefined();
  });

  test('has four letters, a zero and six letters or digits', () => {
    expect(isValidIfsc('HDFC0001234')).toBe(true);
    expect(isValidIfsc('hdfc0001234')).toBe(true);
    expect(isValidIfsc('HDFC1001234')).toBe(false);
    expect(isValidIfsc('HDFC000123')).toBe(false);
  });
});

test('an account number has 9 to 18 digits', () => {
  expect(isValidAccountNo('123456789')).toBe(true);
  expect(isValidAccountNo('12345678')).toBe(false);
  expect(isValidAccountNo('1234567890123456789')).toBe(false);
  expect(isValidAccountNo('12345678A')).toBe(false);
});

describe('hasCheque', () => {
  test('an account with the address of its image has one', () => {
    expect(hasCheque({ cancelCheckUrl: '/api/v1/users/me/bank-details/1/cancel-check?v=1' })).toBe(
      true,
    );
  });

  test('an account typed the legacy way is read by its old field', () => {
    expect(hasCheque({ cancelCheck: '/api/v1/users/x/bank-details/1/cancel-check?v=1' })).toBe(
      true,
    );
    expect(hasCheque({ cancelCheck: 'false' })).toBe(false);
    expect(hasCheque({ cancelCheck: '' })).toBe(false);
    expect(hasCheque({})).toBe(false);
  });
});
