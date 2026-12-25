import type { Bank, BankAccount } from '@oxneer/api';

export const IFSC_LENGTH = 11;
export const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_NO_PATTERN = /^\d{9,18}$/;
export const IFSC_ERROR = 'IFSC has 11 characters: 4 letters, 0, then 6 letters or digits';
export const ACCOUNT_NO_ERROR = 'Account number must be 9–18 digits, numbers only';

/**
 * An account as `useBankAccounts` gives it. `cancelCheck` repeats `cancelCheckUrl` under the name
 * the legacy type has: two screens of other tracks still type their accounts with that type (see
 * "Shared changes needed" of track 10). It goes when they take `BankAccount`.
 */
export type ListedBankAccount = BankAccount & { cancelCheck: string };

/** "•••• 4521": a whole account number is never shown after saving. */
export function maskAccountNo(accountNo: string) {
  return `•••• ${accountNo.slice(-4)}`;
}

/** Short tile label for a bank, e.g. "ICICI Bank" → "ICICI". */
export function bankShortName(bank: Pick<Bank, 'name' | 'ifscPrefix'> | undefined) {
  if (!bank) return '?';
  const first = bank.name.split(/\s+/)[0] ?? '';
  return first.length <= 5 ? first.toUpperCase() : bank.ifscPrefix || first.slice(0, 4);
}

/** "HDFC Bank •••• 0098" */
export function accountLabel(account: Pick<BankAccount, 'bank' | 'accountNo'>) {
  return `${account.bank?.name ?? 'Bank'} ${maskAccountNo(account.accountNo)}`;
}

/** The bank whose IFSC prefix is the first four characters of the code. */
export function findBankByIfsc(banks: Bank[], ifsc: string): Bank | undefined {
  const prefix = ifsc.slice(0, 4).toUpperCase();
  if (prefix.length < 4) return undefined;
  return banks.find((bank) => bank.ifscPrefix?.toUpperCase() === prefix);
}

/** What a person types as an IFSC code, as the code is written: capitals and digits, 11 at most. */
export function asIfscCode(typed: string): string {
  return typed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, IFSC_LENGTH);
}

export function isValidIfsc(ifsc: string) {
  return IFSC_PATTERN.test(ifsc.toUpperCase());
}

export function isValidAccountNo(accountNo: string) {
  return ACCOUNT_NO_PATTERN.test(accountNo);
}

/** Primary first, then by the bank's name. */
export function sortAccounts<Account extends Pick<BankAccount, 'bank' | 'primary'>>(
  accounts: Account[],
): Account[] {
  return [...accounts].sort(
    (one, other) =>
      Number(other.primary) - Number(one.primary) ||
      (one.bank?.name ?? '').localeCompare(other.bank?.name ?? ''),
  );
}

/**
 * Whether the account has an image of a cancelled cheque. Every account has one since the
 * backend asks for it; the address says so. (`cancelCheck` is the legacy name of that field.)
 */
export function hasCheque(account: {
  cancelCheckUrl?: string | null;
  cancelCheck?: string | null;
}) {
  const cheque = account.cancelCheckUrl ?? account.cancelCheck;
  return !!cheque && cheque !== 'false';
}
