'use client';

import { skipOwnStep } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { publicAuctionQueries } from './publicAuctionQueries';

export interface SkipStep {
  skip: (stepId: string) => void;
  /** The step being skipped right now, or null. */
  skippingStepId: string | null;
}

/**
 * Skips an optional step of the person signed in. A skipped step can still be completed, so
 * nothing is asked first. Whatever the backend answers, the record is read again: a refusal says
 * that the step has moved on from what the screen showed (done by the auctioneer, past its
 * deadline), and is told in the backend's sentence.
 */
export function useSkipStep(auctionId: string): SkipStep {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (stepId: string) => skipOwnStep(api, auctionId, stepId),
    onSuccess: () => toast.success('Step skipped. You can still complete it.'),
    onError: tellProblem,
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });

  return {
    skip: (stepId) => mutation.mutate(stepId),
    skippingStepId: mutation.isPending ? mutation.variables : null,
  };
}
