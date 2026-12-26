'use client';

import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';

import { isSetupFrozen } from '../_lib/people';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** The auction with its unit: what it sells or buys. Read when the "Item and price" tab is opened. */
export function useAuctionUnit(auctionId: string) {
  return useQuery(auctionViewQueries.unit(auctionId));
}

/**
 * The steps of the auction, read only where the overview names one: the step the winner of an
 * unfulfilled auction missed. A viewer who may not read the steps is told without the name.
 */
export function useStepsToName(auction: Auction) {
  const { viewer } = useSession();
  const status = statusNameOf(auction.status);
  const steps = useQuery({
    ...participantQueries.steps(auction.id, isSetupFrozen(status)),
    enabled: status === 'UNFULFILLED' && viewer.can(P.auctionWorkflow.read),
  });
  return steps.data;
}

/** One bank account of a participant as their profile holds it now, with its cancelled cheque. */
export function useBankAccountOf(auctionId: string, username: string, bankDetailId: string) {
  return useQuery(participantQueries.bankAccount(auctionId, username, bankDetailId));
}

/** The bank accounts a participant saved in their profile: what a refund account is chosen among. */
export function useAccountsOf(auctionId: string, username: string) {
  return useQuery(participantQueries.accountsOf(auctionId, username));
}
