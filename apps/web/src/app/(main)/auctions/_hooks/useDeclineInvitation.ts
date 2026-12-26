'use client';

import { declineInvitation } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { declineRefusalOf, type DeclinePlace } from '../_lib/decline-invitation';
import type { DeclineProof } from '../_lib/invitation-answer';
import { publicAuctionQueries } from './publicAuctionQueries';

export interface DeclineInvitation {
  decline: (reason: string) => void;
  isDeclining: boolean;
  /** The invitation is declined: now, or as the backend says, before. */
  isDeclined: boolean;
  /** It was declined before this try. */
  wasDeclinedBefore: boolean;
  /** Why the backend refused the last try, in the page's words; null without a refusal. */
  refusal: string | null;
  /** Forgets the last refusal: the person starts over. */
  forget: () => void;
}

/**
 * Declines an invitation with what proves it: the invited address and the code. Nobody needs to
 * be signed in. A refusal the page has words for is shown where the person declines; any other
 * is said in the backend's sentence. Whatever the answer, what was read of the auctions is read
 * again: a declined private auction is shown to the person no more.
 */
export function useDeclineInvitation(
  auctionId: string,
  proof: DeclineProof | null,
  place: DeclinePlace,
): DeclineInvitation {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (reason: string) => {
      if (!proof) throw new Error('Nothing proves whose invitation is declined.');
      return declineInvitation(api, auctionId, { ...proof, comments: reason });
    },
    onError: (problem) => {
      if (!declineRefusalOf(problem, place)) tellProblem(problem);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });

  const refusal = mutation.isError ? declineRefusalOf(mutation.error, place) : null;
  const wasDeclinedBefore = refusal?.kind === 'declined-before';
  return {
    decline: (reason) => mutation.mutate(reason),
    isDeclining: mutation.isPending,
    isDeclined: mutation.isSuccess || wasDeclinedBefore,
    wasDeclinedBefore,
    refusal: refusal?.kind === 'refusal' ? refusal.text : null,
    forget: () => mutation.reset(),
  };
}
