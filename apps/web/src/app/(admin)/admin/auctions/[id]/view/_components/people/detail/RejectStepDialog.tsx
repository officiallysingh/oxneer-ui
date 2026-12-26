'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@oxneer/ui';

import { REASON_MAX, REASON_MIN, reasonProblemOf } from '../../../_lib/end-auction';
import { ReasonField } from '../../ReasonField';

interface RejectStepDialogProps {
  /** "Earnest money deposit". */
  stepName: string;
  /** Whose step it is, by their name. */
  who: string;
  /** What the rejection can end: a winner's mandatory step after its deadline. */
  warning: string | null;
  /** What the backend refused the reason with at the last try. */
  reasonRefusal: string | null;
  onClose: () => void;
  /** Resolves true when the dialog has nothing left to ask. */
  onReject: (reason: string) => Promise<boolean>;
}

/**
 * Rejecting what a participant submitted. It asks for the reason, which they are emailed at once
 * and read on the step: they correct it and submit again.
 */
export function RejectStepDialog({
  stepName,
  who,
  warning,
  reasonRefusal,
  onClose,
  onReject,
}: RejectStepDialogProps) {
  const [reason, setReason] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const canReject = reasonProblemOf(reason) === null && !isBusy;

  const reject = async () => {
    if (!canReject) return;
    setIsBusy(true);
    const isDone = await onReject(reason);
    setIsBusy(false);
    if (isDone) onClose();
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <AlertDialogContent className="max-w-[460px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-lg">
            Reject “{stepName}” of {who}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            The step goes back to {who}, who is emailed your reason at once and can correct it and
            submit again until the step’s deadline.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {warning && (
          <p
            role="alert"
            data-slot="reject-warning"
            className="rounded-md border border-warning/40 bg-warning/15 px-3 py-2 text-sm text-foreground"
          >
            {warning}
          </p>
        )}
        <ReasonField
          value={reason}
          onChange={setReason}
          refused={reasonRefusal}
          disabled={isBusy}
          placeholder="For example: the receipt is unreadable, upload a clearer copy"
          hint={`Emailed to ${who} and shown on their step, so write it for them. ${REASON_MIN} to ${REASON_MAX} characters.`}
        />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={() => void reject()} disabled={!canReject}>
            {isBusy && <Loader2 className="animate-spin" />}
            Reject step
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
