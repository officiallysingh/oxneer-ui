'use client';

import type { BankAccount } from '@oxneer/api';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@oxneer/ui';

import { Picture } from '@/components/common/files/Picture';

import { accountLabel } from './bank-utils';

interface ChequeDialogProps {
  account: BankAccount;
  onClose: () => void;
}

/** The image of the cancelled cheque the backend keeps for an account. */
export function ChequeDialog({ account, onClose }: ChequeDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Cancelled cheque</DialogTitle>
          <DialogDescription>{accountLabel(account)}</DialogDescription>
        </DialogHeader>
        <Picture
          address={account.cancelCheckUrl}
          alt={`Cancelled cheque of ${accountLabel(account)}`}
          className="max-h-[60vh] w-full rounded-md border border-border object-contain"
          fallback={
            <p className="rounded-md bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
              No image is saved for this account. Add one with “Edit details”.
            </p>
          }
        />
      </DialogContent>
    </Dialog>
  );
}
