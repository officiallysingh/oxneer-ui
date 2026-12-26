/**
 * The checklist of one person's steps in an auction: for each step how far they are with it, what
 * they can do about it now and how that is sent, until when, and what the auctioneer did to it.
 *
 * One function makes it from what the backend says: the auction as this person sees it (its
 * steps, its times, the winner's settlement) and their own record (their progress). The backend
 * decides every call again; the checklist only keeps a person from a call that would be refused.
 */
import {
  nameOf,
  type Auction,
  type OwnParticipant,
  type OwnStepProgress,
  type OwnStepState,
  type Step,
} from '@oxneer/api';

import { statusNameOf } from '@/lib/auction/status';
import { durationToSeconds } from '@/lib/format';

import {
  kindOf,
  progressOn,
  stateOf,
  stepsOfPhase,
  type StepKind,
  type StepPhase,
} from './step-progress';
import { canBeEntered, invitationStatusOf, takesPartWith } from './viewer-state';

/** Why a step cannot be worked on now. */
export type StepClosedWhy =
  /** The person only reads the steps: they have not joined, or not accepted their invitation. */
  | 'NOT_TAKING_PART'
  /** Not opened for them: a step after the auction, for anyone but the winner. */
  | 'NOT_OPENED'
  /** Its phase is over: the auction can no longer be entered, or is no longer awarded. */
  | 'PHASE_OVER'
  | 'DEADLINE_PASSED'
  /** The winner missed it, and the auctioneer decides what follows. */
  | 'MISSED'
  /** A payment, and steps before it are still to do. */
  | 'WAITS_FOR_EARLIER'
  /** Done, and of a kind that stays as it is: accepted terms, a payment made online. */
  | 'NOT_CHANGEABLE';

/**
 * What the person can do about a step: complete it (`POST`: the first time, after a rejection,
 * after a skip), change it (`PATCH`: while it is submitted or completed), or nothing.
 */
export type StepWork =
  { how: 'COMPLETE' } | { how: 'CHANGE' } | { how: 'NONE'; why: StepClosedWhy };

export interface ChecklistStep {
  step: Step;
  kind: StepKind;
  /** Its place among the steps of its phase, from 1. */
  number: number;
  /** How far the person is with it, or null while it is not theirs to work on. */
  state: OwnStepState | null;
  progress: OwnStepProgress | null;
  work: StepWork;
  /** Optional and still to do: it can be skipped. */
  canSkip: boolean;
  /** Until when it can be worked on, or null where no time is set for it. */
  dueAt: string | null;
  rejectionReason: string | null;
  /** When the auctioneer did the step in the person's place, while their work is what stands. */
  doneOnBehalfAt: string | null;
  /** The steps a payment waits for, in their order. */
  waitsFor: Step[];
  /**
   * A change of this completed step goes back to the auctioneer: the step waits for their
   * confirmation again and does not count until then.
   */
  changeWaitsForAuctioneer: boolean;
}

export interface Checklist {
  /** The steps before the auction, which let a person in. */
  before: ChecklistStep[];
  /** The steps after it, which the winner settles. */
  after: ChecklistStep[];
}

type ChecklistAuction = Pick<
  Auction,
  'status' | 'workflow' | 'schedule' | 'entryClosesAt' | 'mySettlements' | 'myInvitation'
>;

const PAYMENT_KINDS: readonly StepKind[] = [
  'PRE_AUCTION_PAYMENT_STEP',
  'POST_AUCTION_PAYMENT_STEP',
];

function isPayment(step: Step): boolean {
  return PAYMENT_KINDS.includes(kindOf(step));
}

/** The winner's settlement of a step after the auction: its due time, and whether it was missed. */
function settlementOf(auction: ChecklistAuction, step: Step) {
  const steps = (auction.mySettlements ?? []).flatMap((settlement) => settlement.steps ?? []);
  return steps.find((settled) => settled.stepId === step.id) ?? null;
}

/**
 * Until when a step can be worked on. Before the auction the backend names no instant: it is the
 * start less the step's deadline, and without a deadline the time the entry closes. After the
 * auction the backend names it, for the winner.
 */
function dueAtOf(auction: ChecklistAuction, step: Step, phase: StepPhase): string | null {
  if (phase === 'POST_AUCTION') return settlementOf(auction, step)?.dueAt ?? null;

  const start = auction.schedule?.startTime;
  if (!step.deadline || !start) return auction.entryClosesAt ?? start ?? null;
  const due = Date.parse(start) - durationToSeconds(step.deadline) * 1000;
  return new Date(due).toISOString();
}

/** Whether steps of the phase can be worked on at all, whatever the single step says. */
function isPhaseOpen(auction: ChecklistAuction, phase: StepPhase, now: number): boolean {
  if (phase === 'PRE_AUCTION') return canBeEntered(auction, now);
  const status = statusNameOf(auction.status);
  return status === 'AWARDED' || status === 'SETTLED';
}

/** Whether the step still stands between the person and a payment after it. */
function blocksLaterPayment(step: Step, state: OwnStepState): boolean {
  if (step.mandatory !== true) return false;
  if (state === 'COMPLETED') return false;
  // A payment that was reported no longer blocks, also while the auctioneer has not confirmed it.
  return !(isPayment(step) && state === 'SUBMITTED');
}

/** A kind whose completed step the auctioneer confirmed: it stays so once the auction is settled. */
function isConfirmedByAuctioneer(step: Step): boolean {
  if ('manualApproval' in step) return step.manualApproval === true;
  return 'mode' in step && nameOf(step.mode) === 'OFFLINE';
}

function canBeChanged(auction: ChecklistAuction, step: Step): boolean {
  if (kindOf(step) === 'TNC_FORM_STEP') return false;
  if ('mode' in step && nameOf(step.mode) === 'ONLINE') return false;
  return !(statusNameOf(auction.status) === 'SETTLED' && isConfirmedByAuctioneer(step));
}

interface StepFacts {
  auction: ChecklistAuction;
  step: Step;
  phase: StepPhase;
  state: OwnStepState;
  dueAt: string | null;
  waitsFor: Step[];
  now: number;
}

function workOn({ auction, step, phase, state, dueAt, waitsFor, now }: StepFacts): StepWork {
  if (!isPhaseOpen(auction, phase, now)) return { how: 'NONE', why: 'PHASE_OVER' };
  if (settlementOf(auction, step)?.missed === true) return { how: 'NONE', why: 'MISSED' };
  // After the auction the backend alone says what is late (`missed`): its clock, not this one.
  const isLate = phase === 'PRE_AUCTION' && dueAt !== null && now > Date.parse(dueAt);
  if (isLate) return { how: 'NONE', why: 'DEADLINE_PASSED' };

  if (state === 'SUBMITTED') return { how: 'CHANGE' };
  if (state === 'COMPLETED') {
    return canBeChanged(auction, step) ? { how: 'CHANGE' } : { how: 'NONE', why: 'NOT_CHANGEABLE' };
  }
  if (waitsFor.length > 0) return { how: 'NONE', why: 'WAITS_FOR_EARLIER' };
  return { how: 'COMPLETE' };
}

function canBeSkipped(step: Step, state: OwnStepState, work: StepWork): boolean {
  if (step.mandatory === true || state !== 'PENDING') return false;
  // A payment that waits for other steps can be skipped all the same.
  return work.how === 'COMPLETE' || (work.how === 'NONE' && work.why === 'WAITS_FOR_EARLIER');
}

const NOT_THEIRS = {
  state: null,
  progress: null,
  canSkip: false,
  rejectionReason: null,
  doneOnBehalfAt: null,
  waitsFor: [],
  changeWaitsForAuctioneer: false,
} satisfies Partial<ChecklistStep>;

function phaseChecklist(
  auction: ChecklistAuction,
  record: OwnParticipant | null,
  phase: StepPhase,
  now: number,
): ChecklistStep[] {
  const takesPart = takesPartWith(invitationStatusOf(auction, record));
  // The steps of the phase that still stand before a payment further down, as the list is walked.
  const stillToDo: Step[] = [];

  return stepsOfPhase(auction.workflow, phase).map((step, index) => {
    const shared = { step, kind: kindOf(step), number: index + 1 };
    const dueAt = dueAtOf(auction, step, phase);
    if (!takesPart) {
      return { ...shared, ...NOT_THEIRS, dueAt, work: { how: 'NONE', why: 'NOT_TAKING_PART' } };
    }

    const progress = progressOn(record, step) ?? settlementOf(auction, step)?.progress ?? null;
    if (!progress) {
      return { ...shared, ...NOT_THEIRS, dueAt, work: { how: 'NONE', why: 'NOT_OPENED' } };
    }

    const state = stateOf(progress);
    const isDone = state === 'COMPLETED' || state === 'SUBMITTED';
    const waitsFor = isPayment(step) && !isDone ? [...stillToDo] : [];
    if (blocksLaterPayment(step, state)) stillToDo.push(step);
    const work = workOn({ auction, step, phase, state, dueAt, waitsFor, now });

    return {
      ...shared,
      state,
      progress,
      work,
      canSkip: canBeSkipped(step, state, work),
      dueAt,
      rejectionReason: state === 'REJECTED' ? (progress.rejectionReason ?? null) : null,
      doneOnBehalfAt: progress.doneOnBehalfAt ?? null,
      waitsFor,
      changeWaitsForAuctioneer:
        work.how === 'CHANGE' && state === 'COMPLETED' && isConfirmedByAuctioneer(step),
    };
  });
}

/** The checklist of the person whose record this is, at this moment. */
export function checklistOf(
  auction: ChecklistAuction,
  record: OwnParticipant | null,
  now: number,
): Checklist {
  return {
    before: phaseChecklist(auction, record, 'PRE_AUCTION', now),
    after: phaseChecklist(auction, record, 'POST_AUCTION', now),
  };
}

/** How far a person is with the steps that let them in. */
export interface StepsLeft {
  /** Mandatory steps not completed yet, those that wait for the auctioneer included. */
  left: number;
  /** Of those, the ones the person has done and the auctioneer has still to confirm. */
  waiting: number;
  /** Of those, the ones the person can no longer do: their deadline passed before they did. */
  missed: number;
}

/**
 * What stands between the person and their first offer: the mandatory steps before the auction
 * that are not completed. A submitted step does not count as done until the auctioneer confirms.
 */
export function stepsLeftOf(before: readonly ChecklistStep[]): StepsLeft {
  const open = before.filter(
    (entry) => entry.step.mandatory === true && entry.state !== 'COMPLETED',
  );
  const isWaiting = (entry: ChecklistStep) => entry.state === 'SUBMITTED';
  const isMissed = (entry: ChecklistStep) =>
    !isWaiting(entry) && entry.work.how === 'NONE' && entry.work.why === 'DEADLINE_PASSED';
  return {
    left: open.length,
    waiting: open.filter(isWaiting).length,
    missed: open.filter(isMissed).length,
  };
}

/** The first step the person can complete now: where "Complete the steps" leads. */
export function nextToDo(checklist: Checklist): ChecklistStep | null {
  const all = [...checklist.before, ...checklist.after];
  const canComplete = (entry: ChecklistStep) => entry.work.how === 'COMPLETE';
  return (
    all.find((entry) => canComplete(entry) && entry.step.mandatory === true) ??
    all.find(canComplete) ??
    null
  );
}

/** The step with this id as the checklist has it now, or null: the dialog follows every read. */
export function entryOf(checklist: Checklist, stepId: string | null): ChecklistStep | null {
  if (!stepId) return null;
  const all = [...checklist.before, ...checklist.after];
  return all.find((entry) => entry.step.id === stepId) ?? null;
}
