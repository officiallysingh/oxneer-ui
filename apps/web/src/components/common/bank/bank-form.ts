/** The form of a bank account: its values, their rules, and the requests. */
import type { BankAccount, BankAccountChange, BankAccountCreation } from '@oxneer/api';
import { z } from 'zod';

import { ACCOUNT_NO_ERROR, IFSC_ERROR, isValidAccountNo, isValidIfsc } from './bank-utils';

const typedValues = z.object({
  ifscCode: z.string(),
  /** The id of the bank: found by the IFSC code, unless the person picks another. */
  bank: z.string(),
  /** Typed for a new account, and for a saved one only when its number is replaced. */
  accountNo: z.string(),
  confirmAccountNo: z.string(),
  /** A newly chosen image as a data URL. Empty while none is chosen: a saved image then stays. */
  cancelCheck: z.string(),
  primary: z.boolean(),
});

export type BankFormValues = z.infer<typeof typedValues>;
export type BankFormField = keyof BankFormValues;

export interface BankFormMode {
  /** The account number is typed: always for a new account. */
  changingAccountNo: boolean;
  /** The account is saved, with its image: a new one is not needed. */
  isSaved: boolean;
}

/**
 * The form as it opens. A person's first account is their primary one: the backend would take it
 * as "not primary" and leave them without (BF-10-10).
 */
export function bankFormValuesOf(account: BankAccount | null, isFirst: boolean): BankFormValues {
  return {
    ifscCode: account?.ifscCode ?? '',
    bank: account?.bank.id ?? '',
    accountNo: '',
    confirmAccountNo: '',
    cancelCheck: '',
    primary: account ? account.primary : isFirst,
  };
}

export function bankFormRules({ changingAccountNo, isSaved }: BankFormMode) {
  return typedValues.superRefine((values, context) => {
    const refuse = (field: BankFormField, message: string) =>
      context.addIssue({ code: 'custom', path: [field], message });

    if (!isValidIfsc(values.ifscCode)) refuse('ifscCode', IFSC_ERROR);
    // The bank is asked for once the code is right: it is found by the code, or picked then.
    else if (!values.bank) refuse('bank', 'Choose the bank of this IFSC code');

    if (changingAccountNo) {
      if (!isValidAccountNo(values.accountNo)) refuse('accountNo', ACCOUNT_NO_ERROR);
      else if (values.confirmAccountNo !== values.accountNo) {
        refuse('confirmAccountNo', 'The two account numbers are not the same');
      }
    }
    // The backend takes no account without the image.
    if (!isSaved && !values.cancelCheck) {
      refuse('cancelCheck', 'Add an image of a cancelled cheque of this account');
    }
  });
}

/** `cancelCheck` and `primary` are always there: the backend refuses a new account without either. */
export function bankAccountCreationOf(values: BankFormValues): BankAccountCreation {
  return {
    bank: values.bank,
    ifscCode: values.ifscCode.toUpperCase(),
    accountNo: values.accountNo,
    cancelCheck: values.cancelCheck,
    primary: values.primary,
  };
}

/** Only what changed; the account number only when it is replaced, the image only when a new one is chosen. */
export function bankAccountChangeOf(
  values: BankFormValues,
  saved: BankFormValues,
  changingAccountNo: boolean,
): BankAccountChange {
  const change: BankAccountChange = {};
  if (values.bank !== saved.bank) change.bank = values.bank;
  if (values.ifscCode.toUpperCase() !== saved.ifscCode.toUpperCase()) {
    change.ifscCode = values.ifscCode.toUpperCase();
  }
  if (changingAccountNo) change.accountNo = values.accountNo;
  if (values.cancelCheck) change.cancelCheck = values.cancelCheck;
  if (values.primary !== saved.primary) change.primary = values.primary;
  return change;
}

export function hasBankAccountChange(change: BankAccountChange): boolean {
  return Object.keys(change).length > 0;
}
