'use client';

/**
 * One step of a saved phase changed on its own, through the wizard's frame: added, changed whole
 * under its id, deleted. A refusal about the step comes back for its editor, at its fields.
 */
import { addStep, changeStep, deleteStep } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  stepInputOf,
  stepProblemsOf,
  type StepDraft,
  type StepPhase,
  type StepProblems,
} from '../_lib/wizard/workflow-steps';
import type { AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export type StepOutcome = ChangeOutcome<StepProblems>;

export interface SavedStepChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Gives the phase one more step. */
  add: (step: StepDraft) => Promise<StepOutcome>;
  /** Replaces the saved step with what its editor holds, with the auction's version. */
  change: (stepId: string, step: StepDraft) => Promise<StepOutcome>;
  /** Deletes the step, and with a terms step its document. */
  remove: (stepId: string) => Promise<StepOutcome>;
}

export function useSavedStepChanges(setup: AuctionSetup, phase: StepPhase): SavedStepChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, stepProblemsOf);

  return {
    busy,
    // A step is added and deleted without `If-Match`.
    add: (step) => attempt(() => addStep(api, auctionId, stepInputOf(step, phase))),
    change: (stepId, step) =>
      attempt((ifMatch) => changeStep(api, auctionId, stepId, stepInputOf(step, phase), ifMatch)),
    remove: (stepId) => attempt(() => deleteStep(api, auctionId, stepId)),
  };
}
