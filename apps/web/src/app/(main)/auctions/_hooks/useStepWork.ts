'use client';

import { useState } from 'react';
import { changeOwnStep, completeOwnStep, type OwnStepRequest } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

import { publicAuctionQueries } from './publicAuctionQueries';

/** How a step is sent: completed (`POST`) or, once it was sent, changed (`PATCH`). */
export type SendHow = 'COMPLETE' | 'CHANGE';

interface Sending {
  step: OwnStepRequest;
  how: SendHow;
}

export interface StepWorkOnPage {
  /** The step the dialog shows, or null while it is closed. */
  openStepId: string | null;
  open: (stepId: string) => void;
  close: () => void;
  /** Sends the step as the checklist says it is sent now. */
  send: (step: OwnStepRequest, how: SendHow) => void;
  /** True from the send until the person's record is read again. */
  isSending: boolean;
  /** Why the backend refused the last send; gone with the next send and with another step. */
  problem: unknown;
}

/**
 * The work on one step at a time, in the step dialog: which step is open, and the sending of what
 * the person did in it. Whatever the backend answers, the record is read again before the send
 * counts as over, so the dialog shows the step as it now is: done, waiting for the auctioneer, or,
 * after a refusal, what it became under the screen (past its deadline, done by the auctioneer).
 */
export function useStepWork(auctionId: string): StepWorkOnPage {
  const queryClient = useQueryClient();
  const [openStepId, setOpenStepId] = useState<string | null>(null);
  const sending = useMutation({
    mutationFn: ({ step, how }: Sending) => {
      const sendStep = how === 'CHANGE' ? changeOwnStep : completeOwnStep;
      return sendStep(api, auctionId, step);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: publicAuctionQueries.all }),
  });
  const { mutate, reset } = sending;

  return {
    openStepId,
    open: (stepId) => {
      // A refusal belongs to the step it was said about.
      reset();
      setOpenStepId(stepId);
    },
    close: () => {
      reset();
      setOpenStepId(null);
    },
    send: (step, how) => mutate({ step, how }),
    isSending: sending.isPending,
    problem: sending.error,
  };
}
