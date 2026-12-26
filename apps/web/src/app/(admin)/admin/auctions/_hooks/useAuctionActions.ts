'use client';

import {
  cancelAuction,
  deleteAuction,
  getAuction,
  runOverdueAuction,
  type Auction,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '@/lib/api';
import { statusLabelOf } from '@/lib/auction/status';
import { tellProblem } from '@/lib/forms/show-problem';

import { auctionTitle } from '../_lib/auction-display';
import { auctionQueries } from './auctionQueries';

/** What an action needs of the auction it acts on: a row of the list has it. */
export type ActedOn = Pick<Auction, 'id' | 'title'>;

/** The status the auction has now, in the platform's word; null when it cannot be read. */
async function statusNowOf(auctionId: string): Promise<string | null> {
  try {
    const { data } = await getAuction(api, auctionId, []);
    return statusLabelOf(data.status);
  } catch {
    return null;
  }
}

/**
 * Cancelling, deleting and moving on an auction from the list, each with its message. Whatever shows
 * auctions is read again afterwards, also after a refusal: a refused action means the auction
 * is no longer what the row showed (a job moved it, or someone else acted first). Publishing
 * is not among them: an auction is published from its review, where what publishing freezes
 * can be read first (`usePublishAuction`), and the list only leads there.
 */
export function useAuctionActions() {
  const queryClient = useQueryClient();
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  // As mutations, so that the app handles what no screen does: an ended session, a lost permission.
  const cancellation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelAuction(api, id, reason),
  });
  const deletion = useMutation({ mutationFn: (id: string) => deleteAuction(api, id) });
  const overdueRun = useMutation({ mutationFn: (id: string) => runOverdueAuction(api, id) });

  const track = (id: string, busy: boolean) =>
    setBusyIds((before) => {
      const next = new Set(before);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Does `act` to the auction and says a refusal in the backend's sentence. True when it was done. */
  const actOn = async (auction: ActedOn, act: () => Promise<unknown>): Promise<boolean> => {
    track(auction.id, true);
    try {
      await act();
      return true;
    } catch (problem) {
      // What the app routes itself (no permission any more, the session ended) it also says itself.
      tellProblem(problem);
      return false;
    } finally {
      track(auction.id, false);
      void queryClient.invalidateQueries({ queryKey: auctionQueries.all });
    }
  };

  /** Resolves true when the auction was cancelled. */
  const cancel = async (auction: ActedOn, reason: string): Promise<boolean> => {
    const done = await actOn(auction, () => cancellation.mutateAsync({ id: auction.id, reason }));
    if (done) toast.success(`Cancelled “${auctionTitle(auction)}”`);
    return done;
  };

  /** Resolves true when the auction was deleted. */
  const remove = async (auction: ActedOn): Promise<boolean> => {
    const done = await actOn(auction, () => deletion.mutateAsync(auction.id));
    if (done) toast.success(`Deleted “${auctionTitle(auction)}”`);
    return done;
  };

  /**
   * Does what the platform should have done to the auction by itself. What that was is read from
   * the auction, not from the answer: the message names the status it has now.
   */
  const runOverdue = async (auction: ActedOn): Promise<boolean> => {
    let statusNow: string | null = null;
    const done = await actOn(auction, async () => {
      await overdueRun.mutateAsync(auction.id);
      statusNow = await statusNowOf(auction.id);
    });
    if (!done) return false;
    const title = auctionTitle(auction);
    toast.success(statusNow ? `“${title}” is now ${statusNow}` : `“${title}” was moved on`);
    return true;
  };

  return { busyIds, cancel, remove, runOverdue };
}

export type AuctionActions = ReturnType<typeof useAuctionActions>;
