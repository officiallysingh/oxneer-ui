/**
 * A person's bank accounts: what the bank details step of an auction offers, and where refunds
 * and payouts go. Also the platform's list of banks an account is picked from.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/** A bank of the platform's list. */
export interface Bank {
  id: string;
  name: string;
  /** The first four letters of every IFSC code of the bank. */
  ifscPrefix: string;
}

/**
 * A saved account. `accountNo` is the whole number: a screen shows its last digits only.
 * `cancelCheckUrl` is where the image of the cancelled cheque is read, relative to the API; a
 * new image is a new address.
 */
export interface BankAccount {
  id: string;
  bank: Bank;
  ifscCode: string;
  accountNo: string;
  cancelCheckUrl: string;
  /** Exclusive: making one account primary takes it from the other. None may be primary (BF-10-10). */
  primary: boolean;
}

/**
 * A new account. `cancelCheck` is the image itself, Base64 or a data URL (JPEG, PNG or WebP, at
 * most 300 KB), and `primary` must be said: the backend refuses a request without either.
 */
export type BankAccountCreation = Schemas['BankDetailCreationRQ'];

/**
 * What changes of an account; only what is sent changes. The cheque can be replaced, not
 * removed: `cancelCheck: ""` is refused.
 */
export type BankAccountChange = Schemas['BankDetailUpdationRQ'];

// The document marks a bank's `id` optional; a bank that is listed or saved always has one.
function bankOf(wire: Schemas['BankVM']): Bank {
  return { id: wire.id ?? '', name: wire.name, ifscPrefix: wire.ifscPrefix };
}

function accountOf(wire: Schemas['BankDetailVM']): BankAccount {
  return { ...wire, bank: bankOf(wire.bank) };
}

/** Every bank an account can be at. Read by any signed-in user. */
export async function listBanks(api: Api): Promise<Bank[]> {
  return dataOf(await api.GET('/api/v1/master/banks')).map(bankOf);
}

export async function listOwnBankAccounts(api: Api): Promise<BankAccount[]> {
  return dataOf(await api.GET('/api/v1/users/me/bank-details')).map(accountOf);
}

/** Another user's accounts, for an administrator who may read them. */
export async function listBankAccountsOf(api: Api, username: string): Promise<BankAccount[]> {
  const answer = await api.GET('/api/v1/users/{username}/bank-details', {
    params: { path: { username } },
  });
  return dataOf(answer).map(accountOf);
}

/**
 * Saves a new account. 409 `conflict`: the person has saved this account number already (two
 * people may have the same one). A broken rule is a 400 with its field.
 */
export async function addOwnBankAccount(api: Api, account: BankAccountCreation): Promise<Written> {
  return written(await api.POST('/api/v1/users/me/bank-details', { body: account }));
}

/** 404 `bank-detail-not-found` when the account is gone. */
export async function changeOwnBankAccount(
  api: Api,
  id: string,
  change: BankAccountChange,
): Promise<void> {
  await api.PATCH('/api/v1/users/me/bank-details/{id}', { params: { path: { id } }, body: change });
}

/** An auction the person has entered keeps the account as it was given to it. */
export async function removeOwnBankAccount(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/users/me/bank-details/{id}', { params: { path: { id } } });
}
