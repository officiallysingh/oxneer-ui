import type { BankAccount } from '@oxneer/api';

import {
  bankAccountChangeOf,
  bankAccountCreationOf,
  bankFormRules,
  bankFormValuesOf,
  hasBankAccountChange,
  type BankFormMode,
  type BankFormValues,
} from '../bank-form';

const CHEQUE = 'data:image/jpeg;base64,AAAA';
const SAVED_ACCOUNT: BankAccount = {
  id: '65f0aa',
  bank: { id: 'bank-hdfc', name: 'HDFC Bank', ifscPrefix: 'HDFC' },
  ifscCode: 'HDFC0001234',
  accountNo: '501002003004',
  cancelCheckUrl: '/api/v1/users/me/bank-details/65f0aa/cancel-check?v=1',
  primary: false,
};
const NEW: BankFormValues = {
  ifscCode: 'HDFC0001234',
  bank: 'bank-hdfc',
  accountNo: '501002003004',
  confirmAccountNo: '501002003004',
  cancelCheck: CHEQUE,
  primary: true,
};
const ADDING: BankFormMode = { changingAccountNo: true, isSaved: false };
const EDITING: BankFormMode = { changingAccountNo: false, isSaved: true };

function messagesOf(values: BankFormValues, mode: BankFormMode): Record<string, string> {
  const judged = bankFormRules(mode).safeParse(values);
  if (judged.success) return {};
  const messages: Record<string, string> = {};
  for (const issue of judged.error.issues) messages[String(issue.path[0])] ??= issue.message;
  return messages;
}

describe('bankFormValuesOf', () => {
  test('a person’s first account opens as their primary one', () => {
    expect(bankFormValuesOf(null, true)).toMatchObject({ primary: true, cancelCheck: '' });
    expect(bankFormValuesOf(null, false).primary).toBe(false);
  });

  test('a saved account opens with its bank and code, and without its number or image', () => {
    expect(bankFormValuesOf(SAVED_ACCOUNT, false)).toEqual({
      ifscCode: 'HDFC0001234',
      bank: 'bank-hdfc',
      accountNo: '',
      confirmAccountNo: '',
      cancelCheck: '',
      primary: false,
    });
  });
});

describe('bankFormRules', () => {
  test('a complete new account passes', () => {
    expect(messagesOf(NEW, ADDING)).toEqual({});
  });

  test('a new account cannot be saved without the image of a cancelled cheque', () => {
    expect(messagesOf({ ...NEW, cancelCheck: '' }, ADDING)).toEqual({
      cancelCheck: 'Add an image of a cancelled cheque of this account',
    });
  });

  test('a saved account keeps its image: none has to be chosen', () => {
    expect(messagesOf(bankFormValuesOf(SAVED_ACCOUNT, false), EDITING)).toEqual({});
  });

  test('the IFSC code is told its shape; the bank is asked for only once the code is right', () => {
    expect(messagesOf({ ...NEW, ifscCode: 'HDFC1', bank: '' }, ADDING)).toEqual({
      ifscCode: 'IFSC has 11 characters: 4 letters, 0, then 6 letters or digits',
    });
    expect(messagesOf({ ...NEW, bank: '' }, ADDING)).toEqual({
      bank: 'Choose the bank of this IFSC code',
    });
  });

  test('the account number is 9 to 18 digits, typed twice the same', () => {
    expect(messagesOf({ ...NEW, accountNo: '1234' }, ADDING)).toEqual({
      accountNo: 'Account number must be 9–18 digits, numbers only',
    });
    expect(messagesOf({ ...NEW, confirmAccountNo: '501002003005' }, ADDING)).toEqual({
      confirmAccountNo: 'The two account numbers are not the same',
    });
  });

  test('the number of a saved account is not judged while it is not replaced', () => {
    const typed = { ...bankFormValuesOf(SAVED_ACCOUNT, false), accountNo: '12' };

    expect(messagesOf(typed, EDITING)).toEqual({});
    expect(messagesOf(typed, { ...EDITING, changingAccountNo: true })).toHaveProperty('accountNo');
  });
});

describe('the requests', () => {
  test('a new account always carries the image and "primary"', () => {
    expect(bankAccountCreationOf({ ...NEW, ifscCode: 'hdfc0001234', primary: false })).toEqual({
      bank: 'bank-hdfc',
      ifscCode: 'HDFC0001234',
      accountNo: '501002003004',
      cancelCheck: CHEQUE,
      primary: false,
    });
  });

  test('nothing changed is an empty change', () => {
    const saved = bankFormValuesOf(SAVED_ACCOUNT, false);

    const change = bankAccountChangeOf(saved, saved, false);

    expect(change).toEqual({});
    expect(hasBankAccountChange(change)).toBe(false);
  });

  test('only what changed is sent: a new image, the primary mark', () => {
    const saved = bankFormValuesOf(SAVED_ACCOUNT, false);

    const change = bankAccountChangeOf(
      { ...saved, cancelCheck: CHEQUE, primary: true },
      saved,
      false,
    );

    expect(change).toEqual({ cancelCheck: CHEQUE, primary: true });
  });

  test('the number is sent only when it is replaced', () => {
    const saved = bankFormValuesOf(SAVED_ACCOUNT, false);
    const typed = { ...saved, accountNo: '601002003004', confirmAccountNo: '601002003004' };

    expect(bankAccountChangeOf(typed, saved, false)).toEqual({});
    expect(bankAccountChangeOf(typed, saved, true)).toEqual({ accountNo: '601002003004' });
  });

  test('another bank and code are sent together when both changed', () => {
    const saved = bankFormValuesOf(SAVED_ACCOUNT, false);

    const change = bankAccountChangeOf(
      { ...saved, bank: 'bank-icici', ifscCode: 'icic0000733' },
      saved,
      false,
    );

    expect(change).toEqual({ bank: 'bank-icici', ifscCode: 'ICIC0000733' });
  });
});
