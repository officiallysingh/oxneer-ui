'use client';

import { useState } from 'react';
import { confirmStep, rejectStep, type Participant } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { reasonOf } from '../_lib/end-auction';
import type { StepDetail } from '../_lib/participant-detail';
import { displayNameOf } from '../_lib/people';
import { stepRefusalOf, type StepAction } from '../_lib/step-actions';
import { auctionViewQueries } from './auctionViewQueries';
import { participantQueries } from './participantQueries';

/** The dialog that is open: what it would do, to which step of whom. */
export interface StepAskedAbout {
  action: StepAction;
  participant: Participant;
  step: StepDetail;
}

/** How an action ended, for the dialog that started it. */
type Outcome = 'done' | 'moved' | 'reason' | 'failed';

/**
 * Confirming and rejecting what a participant submitted on a step. Both ask first. After a
 * change the participants are read again, and after a winner's step the whole view: confirming
 * the last one settles the auction, and a rejection after the deadline can end it. After a
 * refusal the view is read again too, because the step or the auction is no longer what the
 * detail showed. Nothing is sent a second time by itself.
 */
export function useStepReview(auctionId: string) {
  const queryClient = useQueryClient();
  const [askedAbout, setAskedAbout] = useState<StepAskedAbout | null>(null);
  /** A reason the backend refused: the reject dialog shows it at its field. */
  const [reasonRefusal, setReasonRefusal] = useState<string | null>(null);
  const [busyStepId, setBusyStepId] = useState<string | null>(null);

  const confirmation = useMutation({
    mutationFn: (step: { participantId: string; stepId: string }) =>
      confirmStep(api, auctionId, step.participantId, step.stepId),
  });
  const rejection = useMutation({
    mutationFn: (step: { participantId: string; stepId: string; reason: string }) =>
      rejectStep(api, auctionId, step.participantId, step.stepId, step.reason),
  });

  const readPeopleAgain = () =>
    void queryClient.invalidateQueries({ queryKey: participantQueries.all(auctionId) });
  const readViewAgain = () =>
    void queryClient.invalidateQueries({ queryKey: auctionViewQueries.of(auctionId) });

  const close = () => {
    setAskedAbout(null);
    setReasonRefusal(null);
  };

  const ask = (action: StepAction, participant: Participant, step: StepDetail) => {
    setReasonRefusal(null);
    setAskedAbout({ action, participant, step });
  };

  /** Runs a change to the step and says how it ended. */
  const change = async (
    { participant, step }: StepAskedAbout,
    run: (ids: { participantId: string; stepId: string }) => Promise<unknown>,
    doneText: string,
  ): Promise<Outcome> => {
    setBusyStepId(step.stepId);
    try {
      await run({ participantId: participant.id ?? '', stepId: step.stepId });
      toast.success(doneText);
      if (step.phase === 'POST_AUCTION') readViewAgain();
      else readPeopleAgain();
      return 'done';
    } catch (problem) {
      const refusal = stepRefusalOf(problem, displayNameOf(participant));
      if (refusal?.kind === 'reason') {
        setReasonRefusal(refusal.text);
        return 'reason';
      }
      if (refusal) toast.error(refusal.text);
      else tellProblem(problem);
      readViewAgain();
      return refusal ? 'moved' : 'failed';
    } finally {
      setBusyStepId(null);
    }
  };

  const nameOfAsked = ({ participant, step }: StepAskedAbout) =>
    `“${step.name}” of ${displayNameOf(participant)}`;

  const confirm = async (): Promise<void> => {
    if (askedAbout?.action !== 'confirm') return;
    const asked = askedAbout;
    close();
    await change(
      asked,
      (ids) => confirmation.mutateAsync(ids),
      `${nameOfAsked(asked)} is confirmed.`,
    );
  };

  /** Resolves true when the dialog has nothing left to ask: rejected, or no longer rejectable. */
  const reject = async (typedReason: string): Promise<boolean> => {
    if (askedAbout?.action !== 'reject') return true;
    setReasonRefusal(null);
    const outcome = await change(
      askedAbout,
      (ids) => rejection.mutateAsync({ ...ids, reason: reasonOf(typedReason) }),
      `${nameOfAsked(askedAbout)} is rejected. They are emailed the reason.`,
    );
    return outcome === 'done' || outcome === 'moved';
  };

  return { askedAbout, ask, close, confirm, reject, reasonRefusal, busyStepId };
}

export type StepReviewActions = ReturnType<typeof useStepReview>;
