'use client';

import type { Auction } from '@oxneer/api';

import { DeleteAuctionDialog } from '../../../_components/DeleteAuctionDialog';
import { auctionTitle } from '../../../_lib/auction-display';
import type { AuctionViewActions } from '../_hooks/useAuctionViewActions';
import { CancelAuctionDialog } from './CancelAuctionDialog';

interface AuctionViewDialogsProps {
  auction: Auction;
  /** Whether cancelling is possible now, by the view's table of actions. */
  canCancel: boolean;
  actions: AuctionViewActions;
}

/** Cancelling and deleting both end the auction for everyone, so both ask first. */
export function AuctionViewDialogs({ auction, canCancel, actions }: AuctionViewDialogsProps) {
  return (
    <>
      <CancelAuctionDialog
        open={actions.askedAbout === 'cancel'}
        auction={auction}
        canStillCancel={canCancel}
        refusal={actions.cancelRefusal}
        onClose={actions.closeDialog}
        onConfirm={actions.cancel}
      />
      <DeleteAuctionDialog
        open={actions.askedAbout === 'delete'}
        name={auctionTitle(auction)}
        onCancel={actions.closeDialog}
        onConfirm={actions.remove}
      />
    </>
  );
}
