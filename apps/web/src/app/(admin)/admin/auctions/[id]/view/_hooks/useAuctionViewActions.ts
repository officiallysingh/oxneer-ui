'use client';

import { useState } from 'react';

import { useAuctionActions, type ActedOn } from '../../../_hooks/useAuctionActions';

/** The dialog that is open: each of the two actions asks before it ends the auction. */
export type AskedAbout = 'cancel' | 'delete' | null;

/**
 * Cancelling and deleting the auction from its view. Both are the list's own actions
 * (`useAuctionActions`): the same calls, messages and re-reads, whichever screen they start on.
 */
export function useAuctionViewActions(auction: ActedOn, onDeleted: () => void) {
  const actions = useAuctionActions();
  const [askedAbout, setAskedAbout] = useState<AskedAbout>(null);

  /** Resolves true when the auction was deleted: it is gone, so the view is left. */
  const remove = async (): Promise<boolean> => {
    const done = await actions.remove(auction);
    if (done) onDeleted();
    return done;
  };

  return {
    askedAbout,
    askToCancel: () => setAskedAbout('cancel'),
    askToDelete: () => setAskedAbout('delete'),
    closeDialog: () => setAskedAbout(null),
    /** Resolves true when the auction was cancelled. */
    cancel: (reason: string) => actions.cancel(auction, reason),
    remove,
    isBusy: actions.busyIds.has(auction.id),
  };
}

export type AuctionViewActions = ReturnType<typeof useAuctionViewActions>;
