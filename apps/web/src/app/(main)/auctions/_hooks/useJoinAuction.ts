'use client';

import { joinAuction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { publicAuctionQueries } from './publicAuctionQueries';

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
    onError: tellProblem,
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });

  return { join: () => mutation.mutate(), isJoining: mutation.isPending };
}
