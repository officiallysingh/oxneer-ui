'use client';

import type { Auction } from '@oxneer/api';
import { nameOf } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import {
  headsAsDefined,
  paymentToRead,
  type HeadToRead,
  type PaymentToRead,
} from '../_lib/payment-due';
import type { ChecklistStep } from '../_lib/step-checklist';
import { publicAuctionQueries } from './publicAuctionQueries';
import { useReader } from './useReader';

export type PaymentDueRead =
  | { kind: 'LOADING' }
  | { kind: 'PROBLEM'; problem: unknown; readAgain: () => void }
  /** The step is not open for the person: what it is made of, as the auction defines it. */
  | { kind: 'DEFINED'; heads: HeadToRead[] }
  /** What the backend says the person pays now. */
  | { kind: 'DUE'; payment: PaymentToRead };

/**
 * What a payment step asks for. Someone the step is open for (a participant's step before the
 * auction, the winner's after it) reads what is due from the backend; anyone else reads the
 * heads as the auction defines them, since the backend answers the call for nobody else.
 */
export function usePaymentDue(auction: Auction, entry: ChecklistStep): PaymentDueRead {
  const { reader, isKnown } = useReader();
  const { step } = entry;
  const stepId = step.id ?? '';
  const isOpenForThem = entry.state !== null;
  const defined = {
    isBeforeAuction: nameOf(step.phase) === 'PRE_AUCTION',
    currency: auction.settings.currency,
    direction: nameOf(auction.direction),
  };

  const due = useQuery({
    ...publicAuctionQueries.paymentDue(auction.id ?? '', stepId, reader),
    enabled: isOpenForThem && isKnown && stepId !== '',
  });

  if (!isOpenForThem) return { kind: 'DEFINED', heads: headsAsDefined(step, defined) };
  if (due.data) return { kind: 'DUE', payment: paymentToRead(step, due.data, defined) };
  if (due.isError) {
    return { kind: 'PROBLEM', problem: due.error, readAgain: () => void due.refetch() };
  }
  return { kind: 'LOADING' };
}
