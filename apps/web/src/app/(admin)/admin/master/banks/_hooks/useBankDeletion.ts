'use client';

import { deleteBank, type Bank } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { useReadBanksAgain } from './useBanksList';

/** Deletes a bank. Answers whether it is gone; whatever comes of it, the banks are read again. */
export function useBankDeletion() {
  const readAgain = useReadBanksAgain();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: (id: string) => deleteBank(api, id) });

  return async (bank: Bank): Promise<boolean> => {
    try {
      await deletion.mutateAsync(bank.id);
      toast.success(`${bank.name} deleted`);
      return true;
    } catch (refusal) {
      tellProblem(refusal);
      return false;
    } finally {
      readAgain();
    }
  };
}
