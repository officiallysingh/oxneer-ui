'use client';

import type { Auction } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';

import { missedStepsOf, type MissedStep } from '../_lib/participant-detail';
import { participantQueries } from './participantQueries';

/**
 * The winners' steps the backend calls missed. Only an awarded auction has any, and only who may
 * read the result (which holds the offers) learns of them here.
 */
export function useMissedSteps(auction: Auction): MissedStep[] {
  const { viewer } = useSession();
  const isAwarded = statusNameOf(auction.status) === 'AWARDED';
  const result = useQuery({
    ...participantQueries.result(auction.id ?? ''),
    enabled: isAwarded && viewer.can(P.offers.read),
  });
  // What was read while the auction was awarded says nothing of it once it has moved on.
  return isAwarded ? missedStepsOf(result.data) : [];
}
