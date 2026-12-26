'use client';

import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import type { Auction } from '@oxneer/api';

import { TypeToConfirmDialog } from '@/components/common/admin/TypeToConfirmDialog';
import { statusLabelOf } from '@/lib/auction/status';

import { auctionTitle } from '../../../_lib/auction-display';
import {
  cancelWarningOf,
  REASON_MAX,
  REASON_MIN,
  reasonOf,
  reasonProblemOf,
  type CancelRefusal,
} from '../_lib/end-auction';
import { ReasonField } from './ReasonField';
import { Notice } from './Notice';

interface CancelAuctionDialogProps {
  open: boolean;
  auction: Auction;
  /** False once the auction moved on under the open dialog: the close ran, someone cancelled it. */
  canStillCancel: boolean;
  /** What the backend refused at the last try, where the dialog says it itself. */
  refusal: CancelRefusal | null;
  onClose: () => void;
  /** Resolves true when the dialog has nothing left to ask. */
  onConfirm: (reason: string) => Promise<boolean>;
}

/** A warning inside the dialog: what cancelling a running auction means, or why it was refused. */
function CancelWarning({ slot, kind, text }: { slot: string; kind?: string; text: string }) {
  return (
    <Notice
      data-slot={slot}
      data-kind={kind}
      role="alert"
      tone="warning"
      className="flex items-start gap-2"
    >
      <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </Notice>
  );
}

/**
 * Cancelling a published or live auction. It ends the auction for everyone and cannot be undone,
 * so it asks for the title, and for a reason: everyone invited or taking part is emailed it.
 */
export function CancelAuctionDialog({
  open,
  auction,
  canStillCancel,
  refusal,
  onClose,
  onConfirm,
}: CancelAuctionDialogProps) {
  const [typed, setTyped] = useState('');

  const name = auctionTitle(auction);
  const liveWarning = cancelWarningOf(auction);
  const refusedReason = refusal?.kind === 'reason' ? refusal.text : null;
  const said = refusal && refusal.kind !== 'reason' ? refusal : null;

  const close = () => {
    setTyped('');
    onClose();
  };

  return (
    <TypeToConfirmDialog
      open={open}
      title={`Cancel auction “${name}”?`}
      description="Nobody can make an offer any more, and everyone invited or taking part is emailed your reason. Reserved stock is released, and payments that can be refunded become refunds due. This can’t be undone."
      confirmText={name}
      confirmLabel="Cancel auction"
      cancelLabel="Keep auction"
      canConfirm={canStillCancel && reasonProblemOf(typed) === null}
      onCancel={close}
      onConfirm={() => onConfirm(reasonOf(typed))}
    >
      {!canStillCancel && (
        <CancelWarning
          slot="cancel-no-longer"
          text={`This auction is now ${statusLabelOf(auction.status)}. It can no longer be cancelled.`}
        />
      )}
      {canStillCancel && liveWarning && (
        <CancelWarning slot="cancel-live-warning" text={liveWarning} />
      )}
      {canStillCancel && said && (
        <CancelWarning slot="cancel-refusal" kind={said.kind} text={said.text} />
      )}
      <ReasonField
        value={typed}
        onChange={setTyped}
        refused={refusedReason}
        disabled={!canStillCancel}
        placeholder="For example: the listed item is no longer available"
        hint={`Emailed to everyone invited or taking part, and kept with the auction. ${REASON_MIN} to ${REASON_MAX} characters.`}
      />
    </TypeToConfirmDialog>
  );
}
