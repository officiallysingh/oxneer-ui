'use client';

import type { Bank } from '@oxneer/api';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';

import { RecordFormBody, RecordFormDialog } from '../../_components/RecordFormDialog';
import type { DialogTarget } from '../../_hooks/useDialogTarget';
import { useBankForm } from '../_hooks/useBankForm';
import type { BankTarget } from '../_lib/bank-form';

interface BankFormDialogProps {
  /** What the dialog is open for. */
  dialog: DialogTarget<BankTarget>;
  /** Every bank: the names and prefixes that are taken. */
  banks: readonly Bank[];
}

/** Adds a bank, or changes one: its name and the four letters its IFSC codes begin with. */
export function BankFormDialog({ dialog, banks }: BankFormDialogProps) {
  const { target } = dialog;
  const saved = target?.kind === 'saved' ? target.saved : null;

  return (
    <RecordFormDialog
      open={dialog.isOpen}
      title={saved ? `Edit ${saved.name}` : 'Add bank'}
      description={
        saved
          ? 'The accounts saved at this bank show its new name.'
          : 'A bank a person can pick for a bank account.'
      }
      onClose={dialog.close}
    >
      {target && (
        <BankForm key={dialog.opening} target={target} banks={banks} onDone={dialog.close} />
      )}
    </RecordFormDialog>
  );
}

interface BankFormProps {
  target: BankTarget;
  banks: readonly Bank[];
  onDone: () => void;
}

function BankForm({ target, banks, onDone }: BankFormProps) {
  const { form, submit, isSaving } = useBankForm(target, banks, onDone);
  const editing = target.kind === 'saved';

  return (
    <RecordFormBody
      onSubmit={submit}
      onCancel={onDone}
      isSaving={isSaving}
      saveLabel={editing ? 'Save changes' : 'Add bank'}
    >
      <ControlledFormField
        control={form.control}
        name="name"
        id="bank-name"
        label="Name"
        required
        marksChange={editing}
        maxLength={256}
        placeholder="HDFC Bank"
        autoComplete="off"
      />
      <ControlledFormField
        control={form.control}
        name="ifscPrefix"
        id="bank-ifscPrefix"
        label="IFSC prefix"
        required
        marksChange={editing}
        maxLength={4}
        placeholder="HDFC"
        autoComplete="off"
        inputClassName="font-mono uppercase"
        hint="The four letters every IFSC code of the bank begins with. An account's IFSC code must begin with them."
      />
    </RecordFormBody>
  );
}
