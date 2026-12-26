import type { Bank } from '@oxneer/api';

import {
  bankChangeOf,
  bankCreationOf,
  bankRules,
  bankValuesOf,
  searchedBanks,
  type BankFormValues,
} from '../bank-form';

const hdfc: Bank = { id: 'b1', name: 'HDFC Bank', ifscPrefix: 'HDFC' };
const icici: Bank = { id: 'b2', name: 'ICICI Bank', ifscPrefix: 'ICIC' };
const banks = [hdfc, icici];

/** The first message of each refused field: the one the form shows. */
function refusals(rules: ReturnType<typeof bankRules>, values: BankFormValues) {
  const byField: Record<string, string> = {};
  for (const issue of rules.safeParse(values).error?.issues ?? []) {
    byField[String(issue.path[0])] ??= issue.message;
  }
  return byField;
}

describe('the rules of a bank', () => {
  const newBank = bankRules({ kind: 'new' }, banks);

  test('a name takes letters, spaces and a few marks, 256 at most', () => {
    expect(
      refusals(newBank, { name: 'Bank of Baroda (U.P.) & Co-op', ifscPrefix: 'BARB' }),
    ).toEqual({});
    expect(refusals(newBank, { name: 'Bank 2', ifscPrefix: 'BARB' })).toEqual({
      name: 'Letters, spaces and & . ( ) - only',
    });
    expect(refusals(newBank, { name: '  ', ifscPrefix: 'BARB' })).toEqual({ name: 'Enter a name' });
    expect(refusals(newBank, { name: 'a'.repeat(257), ifscPrefix: 'BARB' })).toEqual({
      name: '256 characters at most',
    });
  });

  test('a prefix is four letters and is sent in capitals', () => {
    expect(newBank.parse({ name: 'Axis Bank', ifscPrefix: ' utib ' }).ifscPrefix).toBe('UTIB');
    expect(refusals(newBank, { name: 'Axis Bank', ifscPrefix: 'UT1B' })).toEqual({
      ifscPrefix: 'Four letters, as in HDFC',
    });
    expect(refusals(newBank, { name: 'Axis Bank', ifscPrefix: '' })).toEqual({
      ifscPrefix: 'Enter the IFSC prefix',
    });
  });

  test('a name or a prefix another bank has is refused, whatever the case', () => {
    expect(refusals(newBank, { name: 'hdfc bank', ifscPrefix: 'icic' })).toEqual({
      name: 'Another bank has this name',
      ifscPrefix: 'ICICI Bank has this prefix',
    });
  });

  test('a bank keeps its own name and prefix', () => {
    const saved = bankRules({ kind: 'saved', saved: hdfc }, banks);

    expect(refusals(saved, bankValuesOf({ kind: 'saved', saved: hdfc }))).toEqual({});
  });
});

describe('what is sent', () => {
  test('a creation sends both', () => {
    expect(bankCreationOf({ name: 'Axis Bank', ifscPrefix: 'UTIB' })).toEqual({
      name: 'Axis Bank',
      ifscPrefix: 'UTIB',
    });
  });

  test('a change sends only what differs', () => {
    expect(bankChangeOf({ name: 'HDFC Bank', ifscPrefix: 'HDFC' }, hdfc)).toEqual({});
    expect(bankChangeOf({ name: 'HDFC Bank Limited', ifscPrefix: 'HDFC' }, hdfc)).toEqual({
      name: 'HDFC Bank Limited',
    });
    expect(bankChangeOf({ name: 'HDFC Bank', ifscPrefix: 'HDFD' }, hdfc)).toEqual({
      ifscPrefix: 'HDFD',
    });
  });
});

test('banks are found by a part of the name or of the prefix, whatever the case', () => {
  expect(searchedBanks(banks, 'icic')).toEqual([icici]);
  expect(searchedBanks(banks, 'hdfc bank')).toEqual([hdfc]);
  expect(searchedBanks(banks, ' ')).toEqual(banks);
  expect(searchedBanks(banks, 'axis')).toEqual([]);
});
