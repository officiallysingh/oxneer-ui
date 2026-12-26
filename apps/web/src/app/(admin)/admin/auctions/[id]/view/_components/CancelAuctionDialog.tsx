'use client';

import { useId, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import type { Auction } from '@oxneer/api';
import { cn, Label, Textarea } from '@oxneer/ui';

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
function Notice({ slot, kind, text }: { slot: string; kind?: string; text: string }) {
  return (
    <p
      data-slot={slot}
      data-kind={kind}
      role="alert"
      className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-foreground"
    >
      <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </p>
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
  const reasonId = useId();
  const [typed, setTyped] = useState('');
  /** The reason is judged once the person left the field or tried: not at the first letter. */
  const [isJudged, setIsJudged] = useState(false);

  const name = auctionTitle(auction);
  const liveWarning = cancelWarningOf(auction);
  const ownProblem = isJudged ? reasonProblemOf(typed) : null;
  const refusedReason = refusal?.kind === 'reason' ? refusal.text : null;
  const reasonProblem = ownProblem ?? refusedReason;
  const said = refusal && refusal.kind !== 'reason' ? refusal : null;

  const close = () => {
    setTyped('');
    setIsJudged(false);
    onClose();
  };

  return (
    <TypeToConfirmDialog
      open={open}
      title={`Cancel auction “${name}”?`}
      description="Nobody can make an offer any more, and everyone invited or taking part is emailed your reason. Reserved stock is released, and payments that can be refunded become refunds due. This can’t be undone."
      confirmText={name}
      confirmLabel="Cancel auction"
      canConfirm={canStillCancel && reasonProblemOf(typed) === null}
      onCancel={close}
      onConfirm={() => onConfirm(reasonOf(typed))}
    >
      {!canStillCancel && (
        <Notice
          slot="cancel-no-longer"
          text={`This auction is now ${statusLabelOf(auction.status)}. It can no longer be cancelled.`}
        />
      )}
      {canStillCancel && liveWarning && <Notice slot="cancel-live-warning" text={liveWarning} />}
      {canStillCancel && said && <Notice slot="cancel-refusal" kind={said.kind} text={said.text} />}
      <div className="space-y-1.5">
        <Label htmlFor={reasonId}>Reason</Label>
        <Textarea
          id={reasonId}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={() => setIsJudged(typed !== '')}
          disabled={!canStillCancel}
          maxLength={REASON_MAX}
          rows={3}
          aria-invalid={reasonProblem ? true : undefined}
          aria-describedby={`${reasonId}-hint`}
          placeholder="For example: the listed item is no longer available"
        />
        <p
          id={`${reasonId}-hint`}
          role={reasonProblem ? 'alert' : undefined}
          className={cn('text-xs', reasonProblem ? 'text-destructive' : 'text-muted-foreground')}
        >
          {reasonProblem ??
            `Emailed to everyone invited or taking part, and kept with the auction. ${REASON_MIN} to ${REASON_MAX} characters.`}
        </p>
      </div>
    </TypeToConfirmDialog>
  );
}
