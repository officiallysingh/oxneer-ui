'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  addOwnBankAccount,
  changeOwnBankAccount,
  isApiProblem,
  type BankAccount,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { api } from '@/lib/api';
import { showProblemOnForm } from '@/lib/forms/show-problem';

import {
  bankAccountChangeOf,
  bankAccountCreationOf,
  bankFormRules,
  bankFormValuesOf,
  hasBankAccountChange,
  type BankFormValues,
} from './bank-form';
import { bankQueries } from './bankQueries';

interface BankAccountFormOptions {
  /** The account to change; null for a new one. */
  account: BankAccount | null;
  /** The person has no account yet: this one is their primary. */
  isFirst: boolean;
  onSaved: () => void;
}

/** A person has an account number once; two people may have the same (a joint account). */
const SAVED_ALREADY = 'You have saved this account number already';

/** The form that adds a bank account or changes one. A change sends only what was changed. */
export function useBankAccountForm({ account, isFirst, onSaved }: BankAccountFormOptions) {
  const queryClient = useQueryClient();
  const saved = useMemo(() => bankFormValuesOf(account, isFirst), [account, isFirst]);
  const [changingAccountNo, setChangingAccountNo] = useState(account === null);
  const form = useForm<BankFormValues>({
    resolver: zodResolver(bankFormRules({ changingAccountNo, isSaved: account !== null })),
    defaultValues: saved,
  });
  const typed = { ...saved, ...useWatch({ control: form.control }) };

  const save = useMutation({
    mutationFn: async (values: BankFormValues) => {
      if (!account) return void (await addOwnBankAccount(api, bankAccountCreationOf(values)));
      await changeOwnBankAccount(
        api,
        account.id,
        bankAccountChangeOf(values, saved, changingAccountNo),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bankQueries.accounts });
      toast.success(account ? 'Bank account updated' : 'Bank account added');
      onSaved();
    },
    onError: (error) => {
      // The conflict names no field (BF-00-40); the account number is all it can be about.
      if (isApiProblem(error) && error.is('conflict')) {
        return form.setError('accountNo', { type: 'taken', message: SAVED_ALREADY });
      }
      showProblemOnForm(form, error);
    },
  });

  return {
    form,
    typed,
    submit: form.handleSubmit((values) => save.mutate(values)),
    isSaving: save.isPending,
    changingAccountNo,
    replaceAccountNo: () => setChangingAccountNo(true),
    /** A saved account in which nothing was changed: there is nothing to send. */
    hasNothingToSave:
      account !== null &&
      !hasBankAccountChange(bankAccountChangeOf(typed, saved, changingAccountNo)),
  };
}
