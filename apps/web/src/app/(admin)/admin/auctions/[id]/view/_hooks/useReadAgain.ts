'use client';

import { useQueryClient } from '@tanstack/react-query';

import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** How an action ended, for the dialog that started it. */
export type Outcome = 'done' | 'moved' | 'reason' | 'failed';

/**
 * What is read again after a change made from the view: the participants after a change to one
 * of them, the whole view after one that can move the auction itself (a winner's step settles
 * or ends it) and after a refusal, when the screen no longer shows what is true.
 */
export function useReadAgain(auctionId: string) {
  const queryClient = useQueryClient();

  return {
    readPeopleAgain: () =>
      void queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) }),
    readViewAgain: () =>
      void queryClient.invalidateQueries({ queryKey: auctionViewQueries.of(auctionId) }),
  };
}
