'use client';

import { cancelAuction, deleteAuction, type Auction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '@/lib/api';

import { auctionQueries } from '../../../_hooks/auctionQueries';
import { auctionTitle } from '../../../_lib/auction-display';
import { cancelRefusalOf, deleteRefusalOf, type CancelRefusal } from '../_lib/end-auction';

/** The dialog that is open: each of the two actions asks before it ends the auction. */
export type AskedAbout = 'cancel' | 'delete' | null;

/** What the two actions need of the auction. */
type Ended = Pick<Auction, 'id' | 'title'>;

/**
 * Cancelling and deleting the auction from its view. After either, and after any refusal, all
 * that shows auctions is read again: a refusal means the auction is no longer what the screen
 * showed (a job moved it, or someone else acted first), and the view then shows what it is now.
 */
export function useAuctionViewActions(auction: Ended, onDeleted: () => void) {
  const queryClient = useQueryClient();
  const [askedAbout, setAskedAbout] = useState<AskedAbout>(null);
  /** A refusal the cancel dialog shows itself, until the next try or until it is closed. */
  const [cancelRefusal, setCancelRefusal] = useState<CancelRefusal | null>(null);

  const cancellation = useMutation({
    mutationFn: (reason: string) => cancelAuction(api, auction.id, reason),
    // An offer or the close at the same instant is this dialog's to say: the person decides again.
    meta: { handles: ['concurrency-failure-exception', 'optimistic-locking-failure-exception'] },
  });
  const deletion = useMutation({ mutationFn: () => deleteAuction(api, auction.id) });

  const readAgain = () => void queryClient.invalidateQueries({ queryKey: auctionQueries.all });

  /** Resolves true when the dialog has nothing left to ask: cancelled, or no longer cancellable. */
  const cancel = async (reason: string): Promise<boolean> => {
    setCancelRefusal(null);
    try {
      await cancellation.mutateAsync(reason);
      toast.success(`Cancelled “${auctionTitle(auction)}”`);
      return true;
    } catch (problem) {
      const refusal = cancelRefusalOf(problem);
      if (refusal?.kind === 'over') {
        toast.error(refusal.text);
        return true;
      }
      setCancelRefusal(refusal);
      return false;
    } finally {
      readAgain();
    }
  };

  /** Resolves true when the dialog has nothing left to ask: deleted, or no longer deletable. */
  const remove = async (): Promise<boolean> => {
    try {
      await deletion.mutateAsync();
    } catch (problem) {
      const refusal = deleteRefusalOf(problem);
      if (refusal) toast.error(refusal.text);
      readAgain();
      return refusal?.kind === 'over';
    }
    toast.success(`Deleted “${auctionTitle(auction)}”`);
    readAgain();
    // The auction is gone, so the view is left.
    onDeleted();
    return true;
  };

  const closeDialog = () => {
    setAskedAbout(null);
    setCancelRefusal(null);
  };

  return {
    askedAbout,
    askToCancel: () => setAskedAbout('cancel'),
    askToDelete: () => setAskedAbout('delete'),
    closeDialog,
    cancel,
    cancelRefusal,
    remove,
    isBusy: cancellation.isPending || deletion.isPending,
  };
}

export type AuctionViewActions = ReturnType<typeof useAuctionViewActions>;
