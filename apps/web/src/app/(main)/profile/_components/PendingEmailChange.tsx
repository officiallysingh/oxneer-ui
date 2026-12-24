'use client';

import { AuthNotice } from '@/components/auth/AuthNotice';
import { CodeEntry } from '@/components/auth/CodeEntry';
import { TextAction } from '@/components/common/admin/TextAction';

import type { EmailChange } from '../_hooks/useEmailChange';

interface PendingEmailChangeProps {
  change: EmailChange;
  /** The address that waits for its code. */
  waitingEmail: string;
  /** The change was asked for just now: the cursor goes into the code. */
  justAsked: boolean;
  onUseAnotherAddress: () => void;
}

/**
 * A new email that waits for its code. The account keeps its email until the code is entered;
 * then the person is signed out and signs in again.
 */
export function PendingEmailChange({
  change,
  waitingEmail,
  justAsked,
  onUseAnotherAddress,
}: PendingEmailChangeProps) {
  const isLeaving = change.confirm.isSuccess;
  const isBusy = change.confirm.isPending || isLeaving || change.withdraw.isPending;

  return (
    <div className="space-y-4" data-slot="pending-email-change">
      <AuthNotice tone="info">
        <span className="font-medium break-all">{waitingEmail}</span> is waiting for verification.
        Enter the code we sent to it. You are then signed out, and sign in again.
      </AuthNotice>
      <div className="max-w-sm">
        <CodeEntry
          id="profile-email-code"
          error={change.codeFailure}
          submitLabel="Verify new email"
          busyLabel="Verifying…"
          isBusy={isBusy}
          onSubmit={(code) => change.confirm.mutateAsync(code)}
          onResend={change.sendCodeAgain}
          isResending={change.isSendingCode}
          resendSecondsLeft={change.resendSecondsLeft}
          autoFocus={justAsked}
        />
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <TextAction tone="muted" onClick={onUseAnotherAddress} disabled={isBusy}>
          Use another address
        </TextAction>
        <TextAction tone="muted" onClick={() => change.withdraw.mutate()} disabled={isBusy}>
          Cancel change
        </TextAction>
      </p>
    </div>
  );
}
