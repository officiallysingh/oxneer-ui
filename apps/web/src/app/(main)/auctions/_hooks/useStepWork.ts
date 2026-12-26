'use client';

import { useState } from 'react';
import {
  changeOwnStep,
  completeOwnStep,
  type OwnParticipant,
  type OwnStepRequest,
} from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { PropertyValues } from '@/lib/attributes/form-values';

import { progressOn } from '../_lib/step-progress';
import { publicAuctionQueries, type Reader } from './publicAuctionQueries';
import { useReader } from './useReader';

/** How a step is sent: completed (`POST`) or, once it was sent, changed (`PATCH`). */
export type SendHow = 'COMPLETE' | 'CHANGE';

interface Sending {
  step: OwnStepRequest;
  how: SendHow;
}

export interface StepWorkOnPage {
  /** The step the dialog shows, or null while it is closed. */
  openStepId: string | null;
  /** Opens a step, or closes the dialog. Neither while a step is being sent. */
  open: (stepId: string) => void;
  close: () => void;
  /** Sends the step as the checklist says it is sent now. */
  send: (step: OwnStepRequest, how: SendHow) => void;
  /** True from the send until the person's record is read again. */
  isSending: boolean;
  /** Why the backend refused the last send; gone with the next send and with another step. */
  problem: unknown;
  /**
   * What the person typed into each form step and has not sent yet, by the step's id. It is kept
   * here, above the dialog, so that closing the dialog or looking at another step loses nothing.
   * Only what this person typed over the step as it still stands is in it.
   */
  drafts: Readonly<Record<string, PropertyValues>>;
  setDraft: (stepId: string, values: PropertyValues) => void;
}

/**
 * What a person typed into a step, with what it was typed over: who typed it, and the step as it
 * then stood. It counts only while both still hold. On a page that stays open another person can
 * sign in (in another tab), and the auctioneer can do the step in the person's place: answers
 * typed before either would otherwise be sent by someone else, or over someone else's entry.
 */
interface Draft {
  values: PropertyValues;
  typedOver: string;
}

const NO_DRAFTS: Readonly<Record<string, Draft>> = {};

/** Every change of a step, whoever made it, adds to the step's history. */
function standingOf(reader: Reader, record: OwnParticipant | null, stepId: string): string {
  const changes = progressOn(record, { id: stepId })?.history.length ?? 0;
  return `${reader ?? ''}|${changes}`;
}

function without(drafts: Readonly<Record<string, Draft>>, stepId: string) {
  return Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== stepId));
}

/**
 * The work on one step at a time, in the step dialog: which step is open, and the sending of what
 * the person did in it. Whatever the backend answers, the record is read again before the send
 * counts as over, so the dialog shows the step as it now is: done, waiting for the auctioneer, or,
 * after a refusal, what it became under the screen (past its deadline, done by the auctioneer).
 * While a step is being sent the dialog stays on it: the answer, a refusal too, is said there.
 */
export function useStepWork(auctionId: string, record: OwnParticipant | null): StepWorkOnPage {
  const queryClient = useQueryClient();
  const { reader } = useReader();
  const [openStepId, setOpenStepId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState(NO_DRAFTS);
  const sending = useMutation({
    mutationFn: ({ step, how }: Sending) => {
      const sendStep = how === 'CHANGE' ? changeOwnStep : completeOwnStep;
      return sendStep(api, auctionId, step);
    },
    onSettled: async (_answer, refusal, { step }) => {
      await queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all });
      // What was sent is now the saved answer; only after it is read does the draft go, so the
      // form never falls back to the answers of before.
      if (!refusal) setDrafts((drafts) => without(drafts, step.id));
    },
  });
  const { mutate, reset, isPending: isSending } = sending;

  const draftsThatCount = Object.fromEntries(
    Object.entries(drafts)
      .filter(([stepId, draft]) => draft.typedOver === standingOf(reader, record, stepId))
      .map(([stepId, draft]) => [stepId, draft.values]),
  );

  return {
    openStepId,
    open: (stepId) => {
      if (isSending) return;
      // A refusal belongs to the step it was said about.
      reset();
      setOpenStepId(stepId);
    },
    close: () => {
      if (isSending) return;
      reset();
      setOpenStepId(null);
    },
    send: (step, how) => mutate({ step, how }),
    isSending,
    problem: sending.error,
    drafts: draftsThatCount,
    setDraft: (stepId, values) => {
      const typedOver = standingOf(reader, record, stepId);
      setDrafts((before) => ({ ...before, [stepId]: { values, typedOver } }));
    },
  };
}
