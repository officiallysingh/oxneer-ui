'use client';

import type { Bank, BankAccount } from '@oxneer/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { SaveButton } from '@/components/common/admin/SaveButton';

import { BankAccountFields, IFSC_FIELD_ID } from './BankAccountFields';
import { accountLabel } from './bank-utils';
import { bankQueries } from './bankQueries';
import { useBankAccountForm } from './useBankAccountForm';

interface BankAccountDialogProps {
  /** The account to edit; null adds a new one. */
  account: BankAccount | null;
  /**
   * Not needed any more: the dialog reads the platform's banks itself, so it can say when they
   * did not load. It stays until the auction's bank step stops passing it (track 10, shared changes).
   */
  banks?: Bank[];
  /** The user's current primary account, if any. */
  currentPrimary?: BankAccount;
  /** The user has no account yet. Left out, it is read from `currentPrimary`. */
  isFirst?: boolean;
  onClose: () => void;
  /** After the save, once the lists of accounts are read again. */
  onSaved?: () => void;
}

const FORM_ID = 'bank-account-form';

/** Without this the dialog starts at the "?" beside the first label, and its tip opens unasked. */
function startAtTheIfscCode(event: Event) {
  event.preventDefault();
  document.getElementById(IFSC_FIELD_ID)?.focus();
}

/**
 * Add or edit a bank account, IFSC code first: the bank is found by the code's first four
 * letters. Mount it fresh for each open (render conditionally) so its state starts clean.
 */
export function BankAccountDialog({
  account,
  currentPrimary,
  isFirst = !account && !currentPrimary,
  onClose,
  onSaved,
}: BankAccountDialogProps) {
  const banks = useQuery(bankQueries.banks());
  const accountForm = useBankAccountForm({
    account,
    isFirst,
    onSaved: () => {
      onSaved?.();
      onClose();
    },
  });
  const { isSaving } = accountForm;

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent
        className="flex max-h-[92vh] max-w-[500px] flex-col gap-0 p-0"
        onOpenAutoFocus={startAtTheIfscCode}
      >
        <DialogHeader className="px-6 pb-1 pt-5 text-left">
          <DialogTitle className="font-display text-xl">
            {account ? `Edit ${accountLabel(account)}` : 'Add bank account'}
          </DialogTitle>
          <DialogDescription>
            {account
              ? 'An auction you have entered keeps the account as you gave it there.'
              : 'Enter the IFSC code first. It names the bank.'}
          </DialogDescription>
        </DialogHeader>

        <form
          id={FORM_ID}
          noValidate
          onSubmit={accountForm.submit}
          className="flex flex-col gap-4 overflow-y-auto px-6 py-4"
        >
          <BankAccountFields
            accountForm={accountForm}
            account={account}
            banks={banks.data ?? []}
            banksFailed={banks.isError}
            onReadBanksAgain={() => void banks.refetch()}
            isFirst={isFirst}
            currentPrimary={currentPrimary}
          />
        </form>

        <DialogFooter className="gap-2 border-t border-border px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <SaveButton
            form={FORM_ID}
            saving={isSaving}
            label={account ? 'Save changes' : 'Save account'}
            disabled={accountForm.hasNothingToSave}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
