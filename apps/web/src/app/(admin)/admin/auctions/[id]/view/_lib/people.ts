/**
 * What the list says of one participant: whether they take part, whether they may make offers,
 * and how far they are with their steps (ui-status E.1, E.3; auctioneer.md, "The participant
 * list"). The backend stores none of it: each follows from the invitation and the step progress.
 */
import {
  nameOf,
  type AuctionStatusName,
  type InvitationStatusName,
  type Participant,
  type Step,
  type StepStateName,
} from '@oxneer/api';

import { isFinalStatus } from '@/lib/auction/status';

export function invitationStatusOf(participant: Participant): InvitationStatusName | null {
  return participant.invitation ? nameOf(participant.invitation.status) : null;
}

/**
 * Whether the person takes part: they accepted a private auction's invitation, or joined a public
 * auction on their own (`NA`). Nobody works on the steps of anyone else, the auctioneer included.
 */
export function takesPart(participant: Participant): boolean {
  const status = invitationStatusOf(participant);
  return status === 'ACCEPTED' || status === 'NA';
}

const WHY_NOT: Partial<Record<InvitationStatusName, string>> = {
  INVITED: 'Has not accepted the invitation yet',
  ANNOUNCED: 'Has not joined yet',
  DECLINED: 'Declined the invitation',
  EXPIRED: 'The invitation expired',
  CANCELLED: 'The invitation was cancelled',
  REVOKED: 'Participation revoked',
};

/** Why nobody works on this person's steps; null for someone who takes part. */
export function whyNotTakingPart(participant: Participant): string | null {
  const status = invitationStatusOf(participant);
  if (!status) return 'Has not joined yet';
  return WHY_NOT[status] ?? null;
}

export type Eligibility = 'eligible' | 'not-eligible' | 'unknown';

function stateOn(participant: Participant, stepId: string): StepStateName | null {
  const progress = participant.stepProgress?.find((candidate) => candidate.stepId === stepId);
  return progress ? nameOf(progress.state) : null;
}

/**
 * Whether the participant may make offers: they take part, and every mandatory step before the
 * auction is completed. Submitted, rejected, skipped and pending do not count. Which steps are
 * mandatory is the auction's setup: without it (not read yet, or the viewer may not read it)
 * the answer is not known.
 */
export function eligibilityOf(
  participant: Participant,
  steps: readonly Step[] | undefined,
): Eligibility {
  if (!takesPart(participant)) return 'not-eligible';
  if (!steps) return 'unknown';

  const mustBeDone = steps.filter(
    (step) => nameOf(step.phase) === 'PRE_AUCTION' && step.mandatory === true,
  );
  const allDone = mustBeDone.every(
    (step) => step.id != null && stateOn(participant, step.id) === 'COMPLETED',
  );
  return allDone ? 'eligible' : 'not-eligible';
}

/** The steps opened for a participant, counted by where each stands. */
export interface StepCounts {
  total: number;
  done: number;
  /** Submitted: they wait for the auctioneer's confirmation. */
  waiting: number;
  rejected: number;
  skipped: number;
}

export function stepCountsOf(participant: Participant): StepCounts {
  const states = (participant.stepProgress ?? []).map((progress) => nameOf(progress.state));
  const count = (state: StepStateName) => states.filter((name) => name === state).length;
  return {
    total: states.length,
    done: count('COMPLETED'),
    waiting: count('SUBMITTED'),
    rejected: count('REJECTED'),
    skipped: count('SKIPPED'),
  };
}

/** The first step of the participant that waits for the auctioneer, or undefined. */
export function firstStepWaiting(participant: Participant): string | undefined {
  const waiting = (participant.stepProgress ?? []).find(
    (progress) => nameOf(progress.state) === 'SUBMITTED',
  );
  return waiting?.stepId;
}

/** The count of the steps done, and each thing to say beside it, as parts of one sentence. */
export function progressParts(counts: StepCounts): string[] {
  if (counts.total === 0) return ['No steps'];

  const parts = [`${counts.done} of ${counts.total} ${counts.total === 1 ? 'step' : 'steps'} done`];
  if (counts.waiting > 0) parts.push(`${counts.waiting} waiting for you`);
  if (counts.rejected > 0) parts.push(`${counts.rejected} rejected`);
  if (counts.skipped > 0) parts.push(`${counts.skipped} skipped`);
  return parts;
}

/** "3 of 4 steps done, 1 waiting for you" */
export function progressInWords(counts: StepCounts): string {
  return progressParts(counts).join(', ');
}

/**
 * What names the person in a row: the name of their account, else its username, else the email
 * they were invited at. The backend shows a caller nothing of a user they may not see.
 */
export function displayNameOf(participant: Participant): string {
  return (
    participant.name?.trim() ||
    participant.username?.trim() ||
    participant.emailId?.trim() ||
    'Unnamed participant'
  );
}

/**
 * Whether the participants of an auction in this status can still move, and so are read again:
 * until the auction has ended, and on a settled one too, where the winner's optional steps and
 * money that came late are still worked on.
 */
export function participantsStillMove(status: AuctionStatusName): boolean {
  return status === 'SETTLED' || !isFinalStatus(status);
}

/** The setup of an auction is frozen at publishing: from then on its steps are read once. */
export function isSetupFrozen(status: AuctionStatusName): boolean {
  return status !== 'DRAFT' && status !== 'SCHEDULED';
}
