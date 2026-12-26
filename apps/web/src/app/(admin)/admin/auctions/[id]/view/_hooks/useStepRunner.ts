'use client';

import { useState } from 'react';
import type { Participant } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useQueryClient } from '@tanstack/react-query';

import { tellProblem } from '@/lib/forms/show-problem';

import type { StepDetail } from '../_lib/participant-detail';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** The step something is done to, and whose it is. */
export interface StepAsked {
  participant: Participant;
  step: StepDetail;
}

export type StepRun = { done: true } | { done: false; problem: unknown };

/**
 * Runs one change of a participant's step: the review of a submission, or the auctioneer's own
 * work on it. After a change the participants are read again, and after a winner's step the
 * whole view, because such a step can settle the auction or end it. A refusal is given back for
 * the caller to say; nothing is sent a second time by itself.
 */
export function useStepRunner(auctionId: string) {
  const queryClient = useQueryClient();
  const [busyStepId, setBusyStepId] = useState<string | null>(null);

  const readPeopleAgain = () =>
    void queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) });
  const readViewAgain = () =>
    void queryClient.invalidateQueries({ queryKey: auctionViewQueries.of(auctionId) });

  const run = async (
    { step }: StepAsked,
    change: () => Promise<unknown>,
    doneText: string,
  ): Promise<StepRun> => {
    setBusyStepId(step.stepId);
    try {
      await change();
      toast.success(doneText);
      if (step.phase === 'POST_AUCTION') readViewAgain();
      else readPeopleAgain();
      return { done: true };
    } catch (problem) {
      return { done: false, problem };
    } finally {
      setBusyStepId(null);
    }
  };

  /**
   * Says a refusal that leaves nothing to decide (`text`, or the app's words for a failure nobody
   * expected) and reads the view again: the step or the auction is no longer what was shown.
   */
  const tellAndReadAgain = (text: string | null, problem: unknown) => {
    if (text) toast.error(text);
    else tellProblem(problem);
    readViewAgain();
  };

  return { busyStepId, run, tellAndReadAgain };
}
