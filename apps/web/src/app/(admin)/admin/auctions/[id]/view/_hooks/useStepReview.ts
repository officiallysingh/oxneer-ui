'use client';

import { useState } from 'react';
import { confirmStep, rejectStep, type Participant } from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { reasonOf } from '../_lib/end-auction';
import type { StepDetail } from '../_lib/participant-detail';
import { displayNameOf } from '../_lib/people';
import { stepRefusalOf, type ReviewAction } from '../_lib/step-actions';
import { useStepRunner } from './useStepRunner';

/** The dialog that is open: what it would do, to which step of whom. */
export interface StepAskedAbout {
  action: ReviewAction;
  participant: Participant;
  step: StepDetail;
}

/** How an action ended, for the dialog that started it. */
type Outcome = 'done' | 'moved' | 'reason' | 'failed';

/**
 * Confirming and rejecting what a participant submitted on a step. Both ask first. What is read
 * again after a change and after a refusal is the runner's (`useStepRunner`): confirming a
 * winner's last step settles the auction, and a rejection after the deadline can end it.
 */
export function useStepReview(auctionId: string) {
  const runner = useStepRunner(auctionId);
  const [askedAbout, setAskedAbout] = useState<StepAskedAbout | null>(null);
  /** A reason the backend refused: the reject dialog shows it at its field. */
  const [reasonRefusal, setReasonRefusal] = useState<string | null>(null);

  const confirmation = useMutation({
    mutationFn: (step: { participantId: string; stepId: string }) =>
      confirmStep(api, auctionId, step.participantId, step.stepId),
  });
  const rejection = useMutation({
    mutationFn: (step: { participantId: string; stepId: string; reason: string }) =>
      rejectStep(api, auctionId, step.participantId, step.stepId, step.reason),
  });

  const close = () => {
    setAskedAbout(null);
    setReasonRefusal(null);
  };

  const ask = (action: ReviewAction, participant: Participant, step: StepDetail) => {
    setReasonRefusal(null);
    setAskedAbout({ action, participant, step });
  };

  /** Runs a change to the step and says how it ended. */
  const change = async (
    asked: StepAskedAbout,
    send: (ids: { participantId: string; stepId: string }) => Promise<unknown>,
    doneText: string,
  ): Promise<Outcome> => {
    const { participant, step } = asked;
    const ids = { participantId: participant.id ?? '', stepId: step.stepId };
    const ran = await runner.run(asked, () => send(ids), doneText);
    if (ran.done) return 'done';

    const refusal = stepRefusalOf(ran.problem, displayNameOf(participant));
    if (refusal?.kind === 'reason') {
      setReasonRefusal(refusal.text);
      return 'reason';
    }
    runner.tellAndReadAgain(refusal?.text ?? null, ran.problem);
    return refusal ? 'moved' : 'failed';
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

  return {
    askedAbout,
    ask,
    close,
    confirm,
    reject,
    reasonRefusal,
    busyStepId: runner.busyStepId,
  };
}

export type StepReviewActions = ReturnType<typeof useStepReview>;
