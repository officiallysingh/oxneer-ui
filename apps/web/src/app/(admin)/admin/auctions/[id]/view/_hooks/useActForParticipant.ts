'use client';

import { useState } from 'react';
import {
  acceptLatePayment,
  changeStepFor,
  completeStepFor,
  declareDefault,
  declineLatePayment,
  skipStepFor,
  type Participant,
  type StepEntry,
} from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { actRefusalOf, refusalInOneSentence, type ActRefusal } from '../_lib/act-for-participant';
import type { StepDetail } from '../_lib/participant-detail';
import { displayNameOf } from '../_lib/people';
import type { ReviewAction, StepAction } from '../_lib/step-actions';
import { useStepRunner, type StepAsked } from './useStepRunner';

/** What the auctioneer does to a step themselves, beside answering a submission. */
export type ActAction = Exclude<StepAction, ReviewAction>;

/** The dialog that is open: what it would do, to which step of whom. */
export interface ActAskedAbout extends StepAsked {
  action: ActAction;
}

/** A refusal the open dialog shows and stays open for. */
export type RefusalInDialog = Exclude<ActRefusal, { kind: 'moved' }>;

type ActWithoutEntry = Exclude<ActAction, 'complete' | 'change'>;

const SENDS: Record<ActWithoutEntry, typeof skipStepFor> = {
  skip: skipStepFor,
  acceptLate: acceptLatePayment,
  declineLate: declineLatePayment,
  declareDefault,
};

function doneTextOf({ action, participant, step }: ActAskedAbout): string {
  const who = displayNameOf(participant);
  switch (action) {
    case 'complete':
      return `“${step.name}” is completed for ${who}. They are emailed.`;
    case 'change':
      return `“${step.name}” of ${who} is changed. They are emailed.`;
    case 'skip':
      return `“${step.name}” is skipped for ${who}. They are emailed.`;
    case 'acceptLate':
      return `The payment of ${who} is accepted: “${step.name}” is completed.`;
    case 'declineLate':
      return `The payment of ${who} is declined: it is a refund due.`;
    case 'declareDefault':
      return `The auction ended as unfulfilled. ${who} is emailed.`;
  }
}

/**
 * The auctioneer's own work on a participant's step: completing it in their place, changing what
 * was given, skipping an optional one, taking or declining money that came late, and ending the
 * auction over a missed step. Each asks first. A refused entry stays in its dialog with why;
 * any other refusal is said beside it and the view read again (`useStepRunner`).
 */
export function useActForParticipant(auctionId: string) {
  const runner = useStepRunner(auctionId);
  const [askedAbout, setAskedAbout] = useState<ActAskedAbout | null>(null);
  const [refusal, setRefusal] = useState<RefusalInDialog | null>(null);
  const [running, setRunning] = useState<ActAction | null>(null);

  const entering = useMutation({
    mutationFn: (sent: { change: boolean; participantId: string; entry: StepEntry }) =>
      sent.change
        ? changeStepFor(api, auctionId, sent.participantId, sent.entry)
        : completeStepFor(api, auctionId, sent.participantId, sent.entry),
  });
  const acting = useMutation({
    mutationFn: (sent: { action: ActWithoutEntry; participantId: string; stepId: string }) =>
      SENDS[sent.action](api, auctionId, sent.participantId, sent.stepId),
  });

  const close = () => {
    setAskedAbout(null);
    setRefusal(null);
  };

  const ask = (action: ActAction, participant: Participant, step: StepDetail) => {
    setRefusal(null);
    setAskedAbout({ action, participant, step });
  };

  /**
   * Runs what was asked about. True when its dialog has nothing left to ask. Only the dialog of
   * an entry has a place for a refusal (`refusalHasItsPlace`); any other is said beside it.
   */
  const run = async (
    asked: ActAskedAbout,
    send: () => Promise<unknown>,
    refusalHasItsPlace: boolean,
  ): Promise<boolean> => {
    setRefusal(null);
    setRunning(asked.action);
    const ran = await runner.run(asked, send, doneTextOf(asked));
    setRunning(null);
    if (ran.done) return true;

    const refused = actRefusalOf(ran.problem, displayNameOf(asked.participant));
    if (refused && refused.kind !== 'moved' && refusalHasItsPlace) {
      setRefusal(refused);
      return false;
    }
    runner.tellAndReadAgain(refused ? refusalInOneSentence(refused) : null, ran.problem);
    // A step that moved on leaves nothing to enter; after any other failure the dialog stays.
    return refused?.kind === 'moved';
  };

  /**
   * Saves what the open dialog holds for the step. The dialog closes once nothing is left to
   * enter: the step is done, or it moved on under the dialog. A refused entry keeps it open.
   */
  const save = async (entry: StepEntry): Promise<void> => {
    if (askedAbout?.action !== 'complete' && askedAbout?.action !== 'change') return;
    const sent = {
      change: askedAbout.action === 'change',
      participantId: askedAbout.participant.id ?? '',
      entry,
    };
    const isOver = await run(askedAbout, () => entering.mutateAsync(sent), true);
    if (isOver) close();
  };

  const sendFor = (asked: ActAskedAbout & { action: ActWithoutEntry }) =>
    acting.mutateAsync({
      action: asked.action,
      participantId: asked.participant.id ?? '',
      stepId: asked.step.stepId,
    });

  /** Does what a plain question asked about: its dialog has closed at the click. */
  const answer = async (): Promise<void> => {
    const asked = askedAbout;
    if (!asked || asked.action === 'complete' || asked.action === 'change') return;
    close();
    await run(asked, () => sendFor({ ...asked, action: asked.action as ActWithoutEntry }), false);
  };

  /** Ends the auction over the missed step. True when the dialog can close. */
  const endAuction = async (): Promise<boolean> => {
    if (askedAbout?.action !== 'declareDefault') return true;
    const asked = { ...askedAbout, action: 'declareDefault' as const };
    return run(asked, () => sendFor(asked), false);
  };

  return {
    askedAbout,
    ask,
    close,
    save,
    answer,
    endAuction,
    refusal,
    isSaving: entering.isPending,
    busyStepId: runner.busyStepId,
    /** What is on its way for that step: its button shows it. */
    busyAction: running,
  };
}

export type ActForParticipant = ReturnType<typeof useActForParticipant>;
