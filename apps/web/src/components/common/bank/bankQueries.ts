/** The reads of the bank accounts: one key for each, so a write knows what to read again. */
import { listBankAccountsOf, listBanks, listOwnBankAccounts } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';

const HOUR = 60 * 60_000;

export const bankQueries = {
  /** Every list of accounts: the person's own and an administrator's view of somebody's. */
  accounts: ['bank-accounts'] as const,
  own: () =>
    queryOptions({
      queryKey: [...bankQueries.accounts, 'own'] as const,
      queryFn: () => listOwnBankAccounts(api),
    }),
  of: (username: string) =>
    queryOptions({
      queryKey: [...bankQueries.accounts, 'of', username] as const,
      queryFn: () => listBankAccountsOf(api, username),
    }),
  /** The platform's banks change rarely: one read serves the visit. */
  banks: () =>
    queryOptions({
      queryKey: ['banks'] as const,
      queryFn: () => listBanks(api),
      staleTime: HOUR,
    }),
};
