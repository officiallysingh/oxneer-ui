/**
 * The platform's list of banks: what a person picks the bank of an account from. Every signed-in
 * user reads it (`listBanks` in `account/bank-details.ts`); creating, changing and deleting each
 * need their own permission of `master.data.banks`.
 *
 * Nothing here has a version: the last change wins.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';

/**
 * `name` takes letters, spaces and `& . ( ) -`, 256 at most; `ifscPrefix` is four capital letters.
 * No two banks share a name, whatever the case, or a prefix: a 409 `conflict` that names no field.
 */
export type BankCreation = Schemas['BankCreationRQ'];
/** Only what is sent changes, though the document marks both as required. Nothing sent is a 400. */
export type BankChange = Partial<Schemas['BankUpdationRQ']>;

export async function createBank(api: Api, bank: BankCreation): Promise<Written> {
  return written(await api.POST('/api/v1/master/banks', { body: bank }));
}

export async function updateBank(api: Api, id: string, change: BankChange): Promise<void> {
  await api.PATCH('/api/v1/master/banks/{id}', {
    params: { path: { id } },
    // The backend takes a change of one of the two; the document asks for both.
    body: change as Schemas['BankUpdationRQ'],
  });
}

/** 404 `bank-not-found` when the bank is gone. */
export async function deleteBank(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/master/banks/{id}', { params: { path: { id } } });
}
