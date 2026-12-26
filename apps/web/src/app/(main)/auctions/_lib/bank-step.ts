/** The bank details step: which account the person gave, and which one the step offers first. */
import type { BankAccount, OwnParticipant } from '@oxneer/api';

/**
 * The refund account as it was when the person gave it to the auction: a copy the record keeps.
 * A later edit or removal in the profile does not change it; only saving the step again does.
 */
export type GivenAccount = NonNullable<OwnParticipant['bankDetail']>;

export function givenAccountOf(record: OwnParticipant | null): GivenAccount | null {
  return record?.bankDetail ?? null;
}

type OfferedAccount = Pick<BankAccount, 'id' | 'bank' | 'ifscCode' | 'accountNo' | 'primary'>;

interface AccountsToPickFrom {
  accounts: readonly OfferedAccount[];
  given: GivenAccount | null;
  /** The account the person chose and has not sent yet. */
  chosenId: string | undefined;
}

/**
 * The account the step shows as chosen: what the person chose, else the one they gave before,
 * else their primary account, else their only one. An account that is no longer theirs is never
 * chosen, and with several accounts and no primary the person chooses themselves.
 */
export function pickedAccountId({ accounts, given, chosenId }: AccountsToPickFrom): string | null {
  const isTheirs = (id: string | undefined) => accounts.some((account) => account.id === id);
  if (isTheirs(chosenId)) return chosenId!;
  if (isTheirs(given?.id)) return given!.id;
  const primary = accounts.find((account) => account.primary);
  if (primary) return primary.id;
  return accounts.length === 1 ? accounts[0]!.id : null;
}

/** What became of the account the person gave, in their profile, since they gave it. */
export type GivenAccountSince = 'UNCHANGED' | 'CHANGED' | 'REMOVED';

export function givenAccountSince(
  given: GivenAccount,
  accounts: readonly OfferedAccount[],
): GivenAccountSince {
  const now = accounts.find((account) => account.id === given.id);
  if (!now) return 'REMOVED';
  const isAsGiven = now.accountNo === given.accountNo && now.ifscCode === given.ifscCode;
  return isAsGiven ? 'UNCHANGED' : 'CHANGED';
}

/** The copy in the shape the bank components show an account in. */
export function asShownAccount(given: GivenAccount): Omit<OfferedAccount, 'id'> {
  const name = given.bankName ?? 'Bank';
  return {
    bank: { id: '', name, ifscPrefix: given.ifscCode.slice(0, 4) },
    ifscCode: given.ifscCode,
    accountNo: given.accountNo,
    primary: false,
  };
}
