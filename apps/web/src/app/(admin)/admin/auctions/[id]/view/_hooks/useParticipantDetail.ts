'use client';

import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { isFinalStatus, statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';

import { settlementStepsOf, stepDetailsOf } from '../_lib/participant-detail';
import { participantQueries } from './participantQueries';

/**
 * One participant for their detail: the record with every step's progress, read again while the
 * auction can still change, and each step as the detail shows it. The names of the steps and
 * what must be done are the auction's setup, read only by who may read it; a winner's deadlines
 * are the result's.
 */
export function useParticipantDetail(auction: Auction, participantId: string) {
  const { viewer } = useSession();
  const canStillChange = !isFinalStatus(statusNameOf(auction.status));
  const read = useQuery(participantQueries.one(auction.id ?? '', participantId, canStillChange));
  const setup = useQuery({
    ...participantQueries.steps(auction.id ?? ''),
    enabled: viewer.can(P.auctionWorkflow.read),
  });

  const participant = read.data;
  // What a winner's step is due by and whether it was missed, the result says; a step is missed
  // only while the auction is awarded. The result holds the offers too, so not everyone reads it.
  const isWinner = (participant?.stepProgress ?? []).some((progress) => progress.awardId);
  const result = useQuery({
    ...participantQueries.result(auction.id ?? ''),
    enabled: isWinner && statusNameOf(auction.status) === 'AWARDED' && viewer.can(P.offers.read),
  });
  const settlementSteps = settlementStepsOf(result.data, participantId);

  return {
    participant,
    /** The auction's steps; undefined where the viewer may not read them. */
    setupSteps: setup.data,
    steps: participant ? stepDetailsOf(participant, setup.data, auction, settlementSteps) : [],
    isLoading: read.isPending,
    /** Why nothing can be shown. */
    problem: participant ? null : read.error,
    /** A later read failed: what shows is what was read last. */
    isStale: participant !== undefined && read.isError,
    readAgain: () => void read.refetch(),
  };
}
