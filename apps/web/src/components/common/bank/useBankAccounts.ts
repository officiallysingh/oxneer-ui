'use client';

import {
  changeOwnBankAccount,
  isApiProblem,
  removeOwnBankAccount,
  type BankAccount,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';
import { isRoutedProblem } from '@/lib/problem-routing';

import { accountLabel, sortAccounts, type ListedBankAccount } from './bank-utils';
import { bankQueries } from './bankQueries';

/** Whose accounts: the signed-in user's, another user's (read only, for an administrator), or nobody's yet. */
export type BankAccountsSource = 'me' | { username: string } | null;

const NOT_LOADED = 'The bank accounts could not be loaded.';

function sentenceOf(problem: unknown): string | null {
  // The app takes a routed problem (the session ended) to its own page.
  if (isRoutedProblem(problem)) return null;
  return isApiProblem(problem) ? problem.detail : NOT_LOADED;
}

/**
 * The bank accounts of `source`, primary first. For `'me'` also the platform's banks and the
 * actions of a row. The accounts and the banks are two reads: the list shows when the banks fail.
 */
export function useBankAccounts(source: BankAccountsSource) {
  const queryClient = useQueryClient();
  const username = source !== null && source !== 'me' ? source.username : null;
  // While nobody is named yet neither is read, and the list keeps waiting.
  const ownQuery = useQuery({ ...bankQueries.own(), enabled: source === 'me' });
  const othersQuery = useQuery({ ...bankQueries.of(username ?? ''), enabled: username !== null });
  const accountsQuery = username === null ? ownQuery : othersQuery;
  const banksQuery = useQuery({ ...bankQueries.banks(), enabled: source === 'me' });
  const [busyId, setBusyId] = useState<string | null>(null);
  // Beside the state, which a second click in the same moment has not seen yet.
  const isActing = useRef(false);

  const accounts = useMemo<ListedBankAccount[]>(
    () =>
      sortAccounts(accountsQuery.data ?? []).map((account) => ({
        ...account,
        cancelCheck: account.cancelCheckUrl,
      })),
    [accountsQuery.data],
  );

  const reload = () => queryClient.invalidateQueries({ queryKey: bankQueries.accounts });

  /**
   * One action at a time for all the accounts: the primary mark is shared between them, and two
   * actions that cross would leave it where neither meant. Resolves true when it was done.
   */
  async function act(account: BankAccount, action: () => Promise<void>, done: string) {
    if (isActing.current) return false;
    isActing.current = true;
    setBusyId(account.id);
    try {
      await action();
      await reload();
      toast.success(done);
      return true;
    } catch (error) {
      tellProblem(error);
      // A step may have been done before the one that failed: show the accounts as they are.
      void reload();
      return false;
    } finally {
      isActing.current = false;
      setBusyId(null);
    }
  }

  const makePrimary = (account: BankAccount) =>
    act(
      account,
      () => changeOwnBankAccount(api, account.id, { primary: true }),
      `${accountLabel(account)} is now your primary account`,
    );

  /** Removes an account. When it is the primary one, `newPrimary` takes over first. */
  const remove = (account: BankAccount, newPrimary?: BankAccount) =>
    act(
      account,
      async () => {
        if (newPrimary) await changeOwnBankAccount(api, newPrimary.id, { primary: true });
        await removeOwnBankAccount(api, account.id);
      },
      `${accountLabel(account)} removed`,
    );

  return {
    accounts,
    banks: banksQuery.data ?? [],
    primary: accounts.find((account) => account.primary),
    /** Also while nobody is named yet (`source` is null). */
    isLoading: accountsQuery.isPending,
    error: accountsQuery.isError ? sentenceOf(accountsQuery.error) : null,
    /** The account an action is running for; the others wait for it. */
    busyId,
    reload,
    makePrimary,
    remove,
  };
}
