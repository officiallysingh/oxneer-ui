'use client';

import { joinAuction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { joinRefusalOf } from '../_lib/join-problems';
import { publicAuctionQueries } from './publicAuctionQueries';

/**
 * A refusal the page has words for is said in them; "you take part already" is news, not an
 * error. Anything else is said in the backend's sentence, or left to the app where it routes it.
 */
function tellWhyNotJoined(problem: unknown): void {
  const refusal = joinRefusalOf(problem);
  if (!refusal) return tellProblem(problem);
  if (refusal.kind === 'news') toast.info(refusal.text);
  else toast.error(refusal.text);
}

/**
 * Joins a public auction as the person signed in. Whatever the backend answers, the auction and
 * the person's record are read again: after a join there is a record with steps, and after a
 * refusal the state has moved on from what the screen showed.
 */
export function useJoinAuction(auctionId: string): { join: () => void; isJoining: boolean } {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => joinAuction(api, auctionId),
    onSuccess: () => toast.success('You’ve joined this auction'),
    onError: tellWhyNotJoined,
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });

  return { join: () => mutation.mutate(), isJoining: mutation.isPending };
}
