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
} from '@oxneer/api';

import { durationToSeconds, formatDateTime, formatDuration } from '@/lib/format';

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

function millisOf(instant: string | null | undefined): number | null {
  return instant ? Date.parse(instant) : null;
}

function dueOf(step: Step | undefined, phase: StepPhase, auction: Auction): StepDue | null {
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

function detailOf(
  progress: ParticipantStepProgress,
  steps: readonly Step[] | undefined,
  auction: Auction,
): StepDetail {
  const step = steps?.find((candidate) => candidate.id === progress.stepId);
  const type = nameOf(progress.stepType);
  // A winner's step is opened by their award and names it; a step before the auction names none.
  const phase: StepPhase = progress.awardId ? 'POST_AUCTION' : 'PRE_AUCTION';

  return {
    stepId: progress.stepId,
    awardId: progress.awardId ?? null,
    name: step?.name ?? NAME_OF_KIND[type],
    type,
    phase,
    mandatory: step ? step.mandatory === true : null,
    participantOnly: step?.participantOnly === true || type === 'TNC_FORM_STEP',
    state: nameOf(progress.state),
    due: dueOf(step, phase, auction),
    doneForThemAt: progress.doneOnBehalfAt ?? null,
    rejectionReason: progress.rejectionReason ?? null,
    evidence: progress.evidence ?? null,
    latePayment: progress.latePayment ?? null,
    duplicatePayment: progress.duplicatePayment ?? null,
    latePaymentDeclinedAt: progress.latePaymentDeclinedAt ?? null,
    hasForm: FORM_STEPS.includes(type),
    takesFiles: FORM_STEPS.includes(type) || PAYMENT_STEPS.includes(type),
    updatedAt: progress.updatedAt ?? null,
    history: historyLinesOf(progress),
  };
}

/**
 * The steps opened for the participant, in the backend's order (the order of the setup, the
 * winner's steps last). Without the setup (`steps` undefined: not read, or not the viewer's to
 * read) a step is named by its kind.
 */
export function stepDetailsOf(
  participant: Participant,
  steps: readonly Step[] | undefined,
  auction: Auction,
): StepDetail[] {
  return (participant.stepProgress ?? []).map((progress) => detailOf(progress, steps, auction));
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
 * The files a submission of the step names: the receipts of a reported payment, the files in a
 * form's answers. Any other upload of the step was not submitted (yet).
 */
export function submittedFileIdsOf(step: StepDetail, formValues: unknown): string[] {
  if (step.evidence?.type === 'OFFLINE_PAYMENT') return step.evidence.receipts ?? [];
  return step.hasForm ? idsNamedIn(formValues) : [];
}

/** Who uploaded a file and when, and whether a submission names it; null where neither is known. */
export function fileNoteOf(
  file: StoredFile,
  submittedIds: readonly string[],
  timeZone: string,
): string | null {
  if (!file.owner || !file.uploadedAt) return null;

  const uploaded = `Uploaded by ${file.owner} on ${formatDateTime(file.uploadedAt, timeZone)}`;
  const isSubmitted = file.id != null && submittedIds.includes(file.id);
  return isSubmitted ? uploaded : `${uploaded} · not submitted`;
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
