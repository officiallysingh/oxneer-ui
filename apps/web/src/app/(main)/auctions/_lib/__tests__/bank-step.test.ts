import type { OwnParticipant } from '@oxneer/api';

import { CURRENT, SAVINGS } from '@/components/common/bank/testing/bank-testing';

import {
  asShownAccount,
  givenAccountOf,
  givenAccountSince,
  pickedAccountId,
  type GivenAccount,
} from '../bank-step';

const GIVEN: GivenAccount = {
  id: CURRENT.id,
  bankName: 'ICICI Bank',
  ifscCode: CURRENT.ifscCode,
  accountNo: CURRENT.accountNo,
};
const BOTH = [SAVINGS, CURRENT];

describe('the account a person gave', () => {
  test('is the copy their record keeps', () => {
    expect(givenAccountOf({ bankDetail: GIVEN } as OwnParticipant)).toBe(GIVEN);
  });

  test('is none before the step is done, and for someone without a record', () => {
    expect(givenAccountOf({ bankDetail: null } as OwnParticipant)).toBeNull();
    expect(givenAccountOf({} as OwnParticipant)).toBeNull();
    expect(givenAccountOf(null)).toBeNull();
  });
});

describe('the account the step shows as chosen', () => {
  const picked = (part: Partial<Parameters<typeof pickedAccountId>[0]>) =>
    pickedAccountId({ accounts: BOTH, given: null, chosenId: undefined, ...part });

  test('what the person chose comes first', () => {
    expect(picked({ given: GIVEN, chosenId: SAVINGS.id })).toBe(SAVINGS.id);
    expect(picked({ chosenId: CURRENT.id })).toBe(CURRENT.id);
  });

  test('then the account they gave before, also when another is primary', () => {
    expect(picked({ given: GIVEN })).toBe(CURRENT.id);
  });

  test('then their primary account', () => {
    expect(picked({})).toBe(SAVINGS.id);
  });

  test('then their only account, primary or not', () => {
    expect(picked({ accounts: [CURRENT] })).toBe(CURRENT.id);
  });

  test('with several accounts and no primary the person chooses themselves', () => {
    expect(picked({ accounts: [{ ...SAVINGS, primary: false }, CURRENT] })).toBeNull();
  });

  test('with no account there is none to choose', () => {
    expect(picked({ accounts: [] })).toBeNull();
    expect(picked({ accounts: [], given: GIVEN, chosenId: SAVINGS.id })).toBeNull();
  });

  test('an account that is no longer theirs is never chosen: not the chosen one, not the given one', () => {
    expect(picked({ accounts: [SAVINGS], chosenId: CURRENT.id })).toBe(SAVINGS.id);
    expect(picked({ accounts: [SAVINGS], given: GIVEN })).toBe(SAVINGS.id);
  });
});

describe('what became of the given account in the profile', () => {
  test('nothing: it is as it was given', () => {
    expect(givenAccountSince(GIVEN, BOTH)).toBe('UNCHANGED');
  });

  test('its number was changed', () => {
    const edited = { ...CURRENT, accountNo: '601002000000' };

    expect(givenAccountSince(GIVEN, [SAVINGS, edited])).toBe('CHANGED');
  });

  test('its IFSC code was changed', () => {
    const edited = { ...CURRENT, ifscCode: 'ICIC0000999' };

    expect(givenAccountSince(GIVEN, [SAVINGS, edited])).toBe('CHANGED');
  });

  test('making it primary changes nothing of what the auction keeps', () => {
    expect(givenAccountSince(GIVEN, [{ ...CURRENT, primary: true }])).toBe('UNCHANGED');
  });

  test('it was removed', () => {
    expect(givenAccountSince(GIVEN, [SAVINGS])).toBe('REMOVED');
    expect(givenAccountSince(GIVEN, [])).toBe('REMOVED');
  });
});

describe('the copy as the bank components show an account', () => {
  test('carries the bank’s name, the code and the number, and is no primary account', () => {
    expect(asShownAccount(GIVEN)).toEqual({
      bank: { id: '', name: 'ICICI Bank', ifscPrefix: 'ICIC' },
      ifscCode: 'ICIC0000733',
      accountNo: '601002007788',
      primary: false,
    });
  });

  test('a bank that had left the platform when the account was given is just "Bank"', () => {
    expect(asShownAccount({ ...GIVEN, bankName: null }).bank.name).toBe('Bank');
  });
});
