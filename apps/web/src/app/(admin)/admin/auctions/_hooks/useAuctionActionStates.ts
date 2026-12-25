'use client';

import type { Auction } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';
import type { ActionState } from '@/lib/permissions';

import { auctionActions, type AuctionAction } from '../_lib/auction-actions';

/** What the signed-in user may do to this auction: the feature's table, asked for the viewer. */
export function useAuctionActionStates(auction: Auction): ActionState<AuctionAction>[] {
  const { viewer } = useSession();
  return auctionActions(auction, viewer);
}
