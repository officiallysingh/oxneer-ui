'use client';

import { useEffect, useRef } from 'react';
import type { Auction } from '@oxneer/api';
import { useQueryClient } from '@tanstack/react-query';

import { statusNameOf } from '@/lib/auction/status';

import { participantQueries } from './participantQueries';

/**
 * Reads the participants once more when the auction's status moves. What moved it often moved a
 * step too (a winner's last payment settles the auction), and once the status is final nothing
 * polls them any more: without this read the list could keep the step as it was before.
 */
export function useParticipantsFollowStatus(auction: Auction) {
  const queryClient = useQueryClient();
  const status = statusNameOf(auction.status);
  const statusReadFor = useRef(status);

  useEffect(() => {
    if (statusReadFor.current === status) return;
    statusReadFor.current = status;
    void queryClient.invalidateQueries({ queryKey: participantQueries.all(auction.id) });
  }, [status, auction.id, queryClient]);
}
