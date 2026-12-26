'use client';

import { CancelAuctionDialog } from '../../../_components/CancelAuctionDialog';
import { DeleteAuctionDialog } from '../../../_components/DeleteAuctionDialog';
import type { AuctionViewActions } from '../_hooks/useAuctionViewActions';

interface AuctionViewDialogsProps {
  /** The auction's title, which the person types to confirm. */
  name: string;
  actions: AuctionViewActions;
}

/** Cancelling and deleting both end the auction for everyone, so both ask first. */
export function AuctionViewDialogs({ name, actions }: AuctionViewDialogsProps) {
  return (
    <>
      <CancelAuctionDialog
        open={actions.askedAbout === 'cancel'}
        name={name}
        onCancel={actions.closeDialog}
        onConfirm={actions.cancel}
      />
      <DeleteAuctionDialog
        open={actions.askedAbout === 'delete'}
        name={name}
        onCancel={actions.closeDialog}
        onConfirm={actions.remove}
      />
    </>
  );
}
