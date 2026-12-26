'use client';

import { useState } from 'react';
import type { Participant } from '@oxneer/api';

import { TypeToConfirmDialog } from '@/components/common/admin/TypeToConfirmDialog';

import { REASON_MAX, REASON_MIN, reasonProblemOf } from '../../_lib/end-auction';
import { holdsMoney, loginNameOf } from '../../_lib/participant-actions';
import { displayNameOf } from '../../_lib/people';
import { ReasonField } from '../ReasonField';

interface RevokeParticipationDialogProps {
  participant: Participant;
  /** What the backend refused the reason with at the last try. */
  reasonRefusal: string | null;
  onClose: () => void;
  /** Resolves true when the dialog has nothing left to ask. */
  onConfirm: (reason: string) => Promise<boolean>;
}

/**
 * Revoking a participation. It is final: the person can't join, accept or be invited again. So
 * it asks for their username or email, and for the reason they are emailed.
 */
export function RevokeParticipationDialog({
  participant,
  reasonRefusal,
  onClose,
  onConfirm,
}: RevokeParticipationDialogProps) {
  const [reason, setReason] = useState('');
  const who = displayNameOf(participant);

  return (
    <TypeToConfirmDialog
      open
      title={`Revoke the participation of ${who}?`}
      description="They are emailed this reason and can’t take part in this auction again: not by joining, and not by a new invitation. This can’t be undone."
      confirmText={loginNameOf(participant) ?? who}
      monospace
      confirmLabel="Revoke participation"
      canConfirm={reasonProblemOf(reason) === null}
      onCancel={onClose}
      onConfirm={() => onConfirm(reason)}
    >
      {holdsMoney(participant) && (
        <p data-slot="revoke-money-note" className="text-sm text-muted-foreground">
          What they paid stays on the auction’s record and shows on the ledger at once: “Refund due”
          for what its terms return without an award, “Not refundable” for what the terms keep.
          Nothing is refunded by itself.
        </p>
      )}
      <ReasonField
        value={reason}
        onChange={setReason}
        refused={reasonRefusal}
        placeholder="For example: the company registration could not be verified"
        hint={`Emailed to ${who} and shown in their own record, so write it for them. ${REASON_MIN} to ${REASON_MAX} characters.`}
      />
    </TypeToConfirmDialog>
  );
}
