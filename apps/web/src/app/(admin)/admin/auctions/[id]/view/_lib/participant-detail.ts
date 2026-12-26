/**
 * A participant's steps as their detail shows them (auctioneer.md, "The participant list";
 * brief E): each step opened for them with its state, by when it is due, what was given, and
 * every change with who made it. All of it is read from the participant's record and the
 * auction's setup; nothing here is stored.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type BankAccountOfUser,
  type OnlinePayment,
  type Participant,
  type ParticipantStepProgress,
  type Step,
  type StepActionName,
  type StepEvidence,
  type StepStateName,
  type StepTypeName,
  type StoredFile,
  type SettlementStep,
  type AuctionResult,
} from '@oxneer/api';

import { durationToSeconds, formatDateTime, formatDuration } from '@/lib/format';

import { millisOf } from './instants';

export type StepPhase = 'PRE_AUCTION' | 'POST_AUCTION';

/** By when a step is due. */
export type StepDue =
  /** A step before the auction with a deadline: the start less the deadline. */
  | { kind: 'at'; at: number }
  /** A step before the auction without one: as long as the auction can be entered. */
  | { kind: 'entry'; at: number | null }
  /** A winner's step: its deadline counts from the award. `within` is an ISO duration. */
  | { kind: 'after-award'; within: string };

/** One change of a step: "Completed for the participant by auctioneer1 on …". */
export interface HistoryLine {
  key: string;
  what: string;
  by: string;
  at: string;
  /** The reason of a rejection. */
  reason: string | null;
}

export interface StepDetail {
  stepId: string;
  /** The award a winner's step belongs to; null for a step before the auction. */
  awardId: string | null;
  name: string;
  type: StepTypeName;
  phase: StepPhase;
  /** Null where the viewer may not read the auction's setup. */
  mandatory: boolean | null;
  /** Only the participant does this step (the terms): nobody completes it in their place. */
  participantOnly: boolean;
  state: StepStateName;
  due: StepDue | null;
  /**
   * The backend's word that this mandatory step of a winner is past its deadline and still theirs
   * to do while the auction is awarded. False where the result was not read.
   */
  missed: boolean;
  /** Since when the step, as it stands, is the auctioneer's work in the participant's place. */
  doneForThemAt: string | null;
  rejectionReason: string | null;
  evidence: StepEvidence | null;
  /** Online money the step did not take: it came after the deadline, or a second time. */
  latePayment: OnlinePayment | null;
  duplicatePayment: OnlinePayment | null;
  latePaymentDeclinedAt: string | null;
  /** The step asks for a form whose answers can be read. */
  hasForm: boolean;
  /** Files can be uploaded for the step: a payment's receipts, a form's files. */
  takesFiles: boolean;
  /**
   * Every receipt a report of the step named, the replaced ones too: the backend keeps each on
   * the step's record for good.
   */
  reportedReceiptIds: string[];
  /** When the step last changed: what was given is read again from then on. */
  updatedAt: string | null;
  history: HistoryLine[];
}

// ── The step ─────────────────────────────────────────────────────────────────

/** What a step is called where the setup, and with it the name it was given, can't be read. */
const NAME_OF_KIND: Record<StepTypeName, string> = {
  TNC_FORM_STEP: 'Terms and conditions',
  PARTICIPATION_FORM_STEP: 'Participation form',
  FORM_STEP: 'Form',
  BANK_DETAIL_FORM_STEP: 'Refund account',
  PRE_AUCTION_PAYMENT_STEP: 'Payment before the auction',
  POST_AUCTION_PAYMENT_STEP: 'Payment after the auction',
};

const FORM_STEPS: readonly StepTypeName[] = ['PARTICIPATION_FORM_STEP', 'FORM_STEP'];
const PAYMENT_STEPS: readonly StepTypeName[] = [
  'PRE_AUCTION_PAYMENT_STEP',
  'POST_AUCTION_PAYMENT_STEP',
];

function dueOf(
  step: Step | undefined,
  phase: StepPhase,
  auction: Auction,
  settled: SettlementStep | undefined,
): StepDue | null {
  // The result gives a winner's deadline as an instant, counted from their award.
  if (settled?.dueAt) return { kind: 'at', at: Date.parse(settled.dueAt) };
  if (!step) return null;
  if (phase === 'POST_AUCTION') {
    return step.deadline ? { kind: 'after-award', within: step.deadline } : null;
  }

  const startsAt = millisOf(auction.schedule?.startTime);
  if (step.deadline && startsAt !== null) {
    return { kind: 'at', at: startsAt - durationToSeconds(step.deadline) * 1000 };
  }
  return { kind: 'entry', at: millisOf(auction.entryClosesAt) ?? startsAt };
}

/** The receipts of the report that stands and of every report before it, each once. */
function receiptsEverReported(
  progress: Pick<ParticipantStepProgress, 'evidence' | 'history'>,
): string[] {
  const given = [...(progress.history ?? []).map((change) => change.evidence), progress.evidence];
  const receipts = given.flatMap((evidence) =>
    evidence?.type === 'OFFLINE_PAYMENT' ? (evidence.receipts ?? []) : [],
  );
  return [...new Set(receipts)];
}

function detailOf(
  progress: ParticipantStepProgress,
  steps: readonly Step[] | undefined,
  auction: Auction,
  settlementSteps: readonly SettlementStep[],
): StepDetail {
  const step = steps?.find((candidate) => candidate.id === progress.stepId);
  const settled = progress.awardId
    ? settlementSteps.find(
        (candidate) =>
          candidate.stepId === progress.stepId && candidate.progress?.awardId === progress.awardId,
      )
    : undefined;
  const type = nameOf(progress.stepType);
  // A winner's step is opened by their award and names it; a step before the auction names none.
  const phase: StepPhase = progress.awardId ? 'POST_AUCTION' : 'PRE_AUCTION';

  return {
    stepId: progress.stepId,
    awardId: progress.awardId ?? null,
    name: step?.name ?? settled?.name ?? NAME_OF_KIND[type],
    type,
    phase,
    mandatory: step ? step.mandatory === true : (settled?.mandatory ?? null),
    participantOnly: step?.participantOnly === true || type === 'TNC_FORM_STEP',
    state: nameOf(progress.state),
    due: dueOf(step, phase, auction, settled),
    missed: settled?.missed === true,
    doneForThemAt: progress.doneOnBehalfAt ?? null,
    rejectionReason: progress.rejectionReason ?? null,
    evidence: progress.evidence ?? null,
    latePayment: progress.latePayment ?? null,
    duplicatePayment: progress.duplicatePayment ?? null,
    latePaymentDeclinedAt: progress.latePaymentDeclinedAt ?? null,
    hasForm: FORM_STEPS.includes(type),
    takesFiles: FORM_STEPS.includes(type) || PAYMENT_STEPS.includes(type),
    reportedReceiptIds: receiptsEverReported(progress),
    updatedAt: progress.updatedAt ?? null,
    history: historyLinesOf(progress),
  };
}

/**
 * The steps opened for the participant, in the backend's order (the order of the setup, the
 * winner's steps last). Without the setup (`steps` undefined: not read, or not the viewer's to
 * read) a step is named by its kind. A winner's steps are due and missed as the result says
 * (`settlementSteps`: theirs, of `settlementStepsOf`), where it was read.
 */
export function stepDetailsOf(
  participant: Participant,
  steps: readonly Step[] | undefined,
  auction: Auction,
  settlementSteps: readonly SettlementStep[] = [],
): StepDetail[] {
  return (participant.stepProgress ?? []).map((progress) =>
    detailOf(progress, steps, auction, settlementSteps),
  );
}

/**
 * What to say when the address names a step that is not among the participant's: a step taken
 * out of the auction since the link was written, or a mistyped address. Null where it is there.
 */
export function namedStepNotFoundText(
  steps: readonly Pick<StepDetail, 'stepId'>[],
  namedStepId: string | null,
  who: string,
): string | null {
  if (!namedStepId || steps.some((step) => step.stepId === namedStepId)) return null;
  return `The step this address names is not one of ${who}’s steps. Their steps are shown as they stand.`;
}

/** The steps the result holds for this participant's awards; none for who won nothing. */
export function settlementStepsOf(
  result: Pick<AuctionResult, 'settlements'> | undefined,
  participantId: string,
): SettlementStep[] {
  const theirs = (result?.settlements ?? []).filter(
    (settlement) => settlement.participantId === participantId,
  );
  return theirs.flatMap((settlement) => settlement.steps ?? []);
}

/** A winner's step the backend calls missed, and whose it is. */
export interface MissedStep {
  participantId: string;
  stepId: string;
  name: string;
}

/** Every step of the result that is missed: what the auction waits for a decision on. */
export function missedStepsOf(
  result: Pick<AuctionResult, 'settlements'> | undefined,
): MissedStep[] {
  return (result?.settlements ?? []).flatMap((settlement) =>
    (settlement.steps ?? [])
      .filter((step) => step.missed)
      .map((step) => ({
        participantId: settlement.participantId ?? '',
        stepId: step.stepId ?? '',
        name: step.name ?? 'A step',
      })),
  );
}

/** A little after the deadline, so the backend has it behind itself when it is asked. */
const AFTER_A_DEADLINE_MS = 1_000;

/**
 * In how long the result is read again: slowly, as the view, but just after the next deadline of
 * a winner's step that is still to do, since that is when it turns to missed. This device's
 * clock only says when to ask; what is missed the backend says.
 */
export function settlementReadInterval(
  result: Pick<AuctionResult, 'settlements'> | undefined,
  now: number,
  slowly: number,
): number {
  const steps = (result?.settlements ?? []).flatMap((settlement) => settlement.steps ?? []);
  const waits = steps
    .filter((step) => !step.missed && step.dueAt)
    .map((step) => Date.parse(step.dueAt as string) + AFTER_A_DEADLINE_MS - now)
    .filter((wait) => wait > 0);
  return Math.min(slowly, ...waits);
}

// ── Its history ──────────────────────────────────────────────────────────────

const DONE_BY_THE_PERSON: Record<StepActionName, string> = {
  OPENED: 'Opened',
  SUBMITTED: 'Submitted',
  COMPLETED: 'Completed',
  CHANGED: 'Changed',
  SKIPPED: 'Skipped',
  CONFIRMED: 'Confirmed',
  REJECTED: 'Rejected',
  LATE_PAYMENT_RECEIVED: 'An online payment arrived after the deadline',
  DUPLICATE_PAYMENT_RECEIVED: 'A second online payment arrived',
  LATE_PAYMENT_DECLINED: 'The online payment was declined: to be refunded',
};

/** Every change of the step, the oldest first, as the backend keeps them. */
export function historyLinesOf(progress: Pick<ParticipantStepProgress, 'history'>): HistoryLine[] {
  return progress.history.map((change, index) => {
    const action = nameOf(change.action);
    const what = DONE_BY_THE_PERSON[action];
    return {
      key: `${index}-${action}`,
      // Only a completion, a change and a skip are ever made in the participant's place.
      what: change.onBehalf === true ? `${what} for the participant` : what,
      by: change.actor,
      at: change.actedAt,
      reason: change.reason ?? null,
    };
  });
}

// ── Its files ────────────────────────────────────────────────────────────────

/** Every text in the answers of a form, however deep: among them are the ids of its files. */
export function idsNamedIn(values: unknown): string[] {
  if (typeof values === 'string') return [values];
  if (Array.isArray(values)) return values.flatMap(idsNamedIn);
  if (values && typeof values === 'object') return Object.values(values).flatMap(idsNamedIn);
  return [];
}

/**
 * The files the step's record keeps: the receipts of every report of a payment, the files a
 * form's answers name. Any other upload of the step was not submitted (yet). Null while that is
 * not known: `formValues` is undefined until a form's answers are read.
 */
export function submittedFileIdsOf(step: StepDetail, formValues: unknown): string[] | null {
  if (!step.hasForm) return step.reportedReceiptIds;
  return formValues === undefined ? null : idsNamedIn(formValues);
}

/**
 * Who uploaded a file and when, and that no submission names it where that is known
 * (`submittedIds` is null where it is not); null where neither is known.
 */
export function fileNoteOf(
  file: StoredFile,
  submittedIds: readonly string[] | null,
  timeZone: string,
): string | null {
  if (!file.owner || !file.uploadedAt) return null;

  const uploaded = `Uploaded by ${file.owner} on ${formatDateTime(file.uploadedAt, timeZone)}`;
  return isUnusedUpload(file, submittedIds) ? `${uploaded} · not submitted` : uploaded;
}

/** Only an upload that is known to be on no submission can be deleted: the backend keeps the rest. */
export function isUnusedUpload(file: StoredFile, submittedIds: readonly string[] | null): boolean {
  return submittedIds !== null && !submittedIds.includes(file.id ?? '');
}

// ── The refund account ───────────────────────────────────────────────────────

/** The account as it was given at the step: the copy the participant's record keeps. */
type AccountAsGiven = NonNullable<Participant['bankDetail']>;

/**
 * What to say beside the cheque when the profile's account is no longer the one that was given:
 * the cheque is the profile's, and may be another account's by now. Null while both agree.
 */
export function chequeWarningOf(given: AccountAsGiven, now: BankAccountOfUser): string | null {
  const isTheSame = given.accountNo === now.accountNo && given.ifscCode === now.ifscCode;
  return isTheSame
    ? null
    : 'The participant has changed this account in their profile since: ask them which one is right before you refund.';
}

/** Why the cheque can't be shown, or null for a failure that reading again may mend. */
export function chequeGoneTextOf(error: unknown): string | null {
  if (!isApiProblem(error) || error.status !== 404) return null;
  if (error.code === 'bank-detail-not-found') {
    return 'The participant has deleted this account from their profile; the cheque is no longer available. The account above still stands as it was given.';
  }
  // An account the viewer may not manage (a system-level user) answers as if there were no user.
  return 'The cheque of this account is not available to you.';
}

// ── A part that could not be read ────────────────────────────────────────────

/** What to say where one part of the detail (the answers, the files) could not be read. */
export interface PartProblem {
  text: string;
  /** Whether reading again can give another answer. */
  canRetry: boolean;
}

/** `what` in the plural, as the sentence needs it: "answers", "files". */
export function partProblemOf(error: unknown, what: string): PartProblem {
  if (isApiProblem(error) && error.status === 403) {
    return { text: `You may not read the ${what}.`, canRetry: false };
  }
  if (isApiProblem(error) && error.status === 404) {
    return { text: `The ${what} are no longer there.`, canRetry: false };
  }
  return { text: `The ${what} could not be read.`, canRetry: true };
}

// ── The due time in words ────────────────────────────────────────────────────

/** How long after the award a winner's step is due: "Due within 3 days of the award". */
export function dueAfterAwardText(within: string): string {
  return `Due within ${formatDuration(within)} of the award`;
}
