'use client';

import type { Participant } from '@oxneer/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { maskAccountNo } from '@/components/common/bank/bank-utils';
import { Picture } from '@/components/common/files/Picture';

import { participantQueries } from '../../../_hooks/participantQueries';
import { chequeGoneTextOf, chequeWarningOf } from '../../../_lib/participant-detail';

interface RefundChequeDialogProps {
  auctionId: string;
  username: string;
  /** The account as it was given at the step. */
  given: NonNullable<Participant['bankDetail']>;
  onClose: () => void;
}

/**
 * The cancelled cheque of a participant's refund account. It is the profile's as it is now, so
 * an account changed or deleted since says so: the cheque may be another account's.
 */
export function RefundChequeDialog({
  auctionId,
  username,
  given,
  onClose,
}: RefundChequeDialogProps) {
  const account = useQuery(participantQueries.bankAccount(auctionId, username, given.id ?? ''));
  const goneText = account.isError ? chequeGoneTextOf(account.error) : null;
  const warning = account.data ? chequeWarningOf(given, account.data) : null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Cancelled cheque</DialogTitle>
          <DialogDescription>
            {given.bankName ?? 'Bank'} {maskAccountNo(given.accountNo)}
          </DialogDescription>
        </DialogHeader>

        {account.isPending && <Skeleton className="h-48 w-full" />}

        {goneText && (
          <p role="alert" data-slot="cheque-gone" className="rounded-md bg-muted px-4 py-6 text-sm">
            {goneText}
          </p>
        )}

        {account.isError && !goneText && (
          <p role="alert" className="text-sm text-destructive">
            The cheque could not be read.
            <Button
              variant="link"
              size="sm"
              className="ml-1 h-auto p-0"
              onClick={() => void account.refetch()}
            >
              Read again
            </Button>
          </p>
        )}

        {account.data && (
          <>
            {warning && (
              <p
                role="alert"
                data-slot="cheque-warning"
                className="rounded-md border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-foreground"
              >
                {warning}
              </p>
            )}
            <Picture
              address={account.data.cancelCheckUrl}
              alt={`Cancelled cheque of ${given.bankName ?? 'the account'} ${maskAccountNo(given.accountNo)}`}
              className="max-h-[60vh] w-full rounded-md border border-border object-contain"
              fallback={
                <p className="rounded-md bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                  No image of a cheque is saved for this account.
                </p>
              }
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
