/**
 * The steps an auction asks of its participants, and how far one participant is with them. The
 * steps are the auction's (`workflow`), the progress is in the participant's own record
 * (`stepProgress`), one entry for each step opened for them: the two meet at the step's id.
 */
import {
  nameOf,
  type KindOf,
  type NameOf,
  type OwnParticipant,
  type OwnStepProgress,
  type OwnStepState,
  type Step,
} from '@oxneer/api';

/** Before the auction: to be let in. After it: what the winner settles. */
export type StepPhase = NameOf<Step['phase']>;
export type StepKind = KindOf<Step>;

/** The steps of one phase, in the order the auctioneer gave them. */
export function stepsOfPhase(
  workflow: readonly Step[] | null | undefined,
  phase: StepPhase,
): Step[] {
  return (workflow ?? [])
    .filter((step) => nameOf(step.phase) === phase)
    .sort((first, second) => (first.order ?? 0) - (second.order ?? 0));
}

/** The participant's progress on a step, or nothing when the step was not opened for them. */
export function progressOn(
  record: Pick<OwnParticipant, 'stepProgress'> | null,
  step: Pick<Step, 'id'>,
): OwnStepProgress | null {
  if (!step.id) return null;
  return record?.stepProgress?.find((progress) => progress.stepId === step.id) ?? null;
}

export function stateOf(progress: OwnStepProgress): OwnStepState {
  return nameOf(progress.state);
}

/**
 * Whether every mandatory step of the phase is completed. A step that waits for the auctioneer's
 * confirmation does not count, nor does a rejected or skipped one, nor one that was never opened.
 */
export function hasCompletedMandatorySteps(
  workflow: readonly Step[] | null | undefined,
  record: Pick<OwnParticipant, 'stepProgress'> | null,
  phase: StepPhase,
): boolean {
  return stepsOfPhase(workflow, phase)
    .filter((step) => step.mandatory === true)
    .every((step) => {
      const progress = progressOn(record, step);
      return progress !== null && stateOf(progress) === 'COMPLETED';
    });
}

const KIND_IN_WORDS: Record<StepKind, string> = {
  TNC_FORM_STEP: 'Terms and conditions',
  PARTICIPATION_FORM_STEP: 'Participation form',
  FORM_STEP: 'Form',
  BANK_DETAIL_FORM_STEP: 'Bank details',
  PRE_AUCTION_PAYMENT_STEP: 'Payment',
  POST_AUCTION_PAYMENT_STEP: 'Payment',
};

/** What kind of step it is, in the words of a participant: "Bank details". */
export function kindInWords(step: Pick<Step, 'type'>): string {
  // Each kind of step names its own type, so the name is read off the one entry there is.
  const kind = Object.keys(step.type)[0] as StepKind;
  return KIND_IN_WORDS[kind];
}

export interface StateWords {
  text: string;
  tone: 'muted' | 'info' | 'destructive' | 'success';
}

const STATE_IN_WORDS: Record<OwnStepState, StateWords> = {
  PENDING: { text: 'To do', tone: 'muted' },
  SUBMITTED: { text: 'Waiting for the auctioneer', tone: 'info' },
  REJECTED: { text: 'Rejected', tone: 'destructive' },
  SKIPPED: { text: 'Skipped', tone: 'muted' },
  COMPLETED: { text: 'Done', tone: 'success' },
};

/** How far the participant is with a step, as they read it. */
export function stateInWords(progress: OwnStepProgress): StateWords {
  return STATE_IN_WORDS[stateOf(progress)];
}
