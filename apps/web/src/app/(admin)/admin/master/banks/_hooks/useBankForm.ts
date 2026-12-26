'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { createBank, updateBank, type Bank } from '@oxneer/api';

import { api } from '@/lib/api';

import { useRecordForm } from '../../_hooks/useRecordForm';
import {
  bankChangeOf,
  bankCreationOf,
  bankRules,
  bankValuesOf,
  type BankFormValues,
  type BankTarget,
} from '../_lib/bank-form';
import { useReadBanksAgain } from './useBanksList';

/** The form that adds a bank or changes one. `banks` are all of them: the names and prefixes that are taken. */
export function useBankForm(target: BankTarget, banks: readonly Bank[], onDone: () => void) {
  return useRecordForm<BankFormValues>({
    resolver: zodResolver(bankRules(target, banks)),
    saved: bankValuesOf(target),
    changesNothing: (values) =>
      target.kind === 'saved' && Object.keys(bankChangeOf(values, target.saved)).length === 0,
    send: (values) =>
      target.kind === 'saved'
        ? updateBank(api, target.saved.id, bankChangeOf(values, target.saved))
        : createBank(api, bankCreationOf(values)),
    saidWhenSaved: (values) => `${values.name} ${target.kind === 'saved' ? 'saved' : 'added'}`,
    // A conflict that still comes is of the name or of the prefix; the backend's sentence says
    // which, and the list read again shows the bank that has it.
    readAgain: useReadBanksAgain(),
    onDone,
  });
}
