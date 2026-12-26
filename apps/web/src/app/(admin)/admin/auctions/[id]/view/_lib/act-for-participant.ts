/**
 * Acting on a step in a participant's place (auctioneer.md, "Complete a step for the
 * participant" to "A missed deadline: the auctioneer decides"; payments.md, "The auctioneer
 * records a payment made outside the platform"): what each action is called, what it asks
 * first, what is sent for each kind of step, and how a refusal is said.
 */
import {
  isApiProblem,
  nameOf,
  type ApiProblem,
  type Auction,
  type PropertyDefinition,
  type StepEntry,
} from '@oxneer/api';

import { propertyErrorsOf, valuesToSend, type PropertyValues } from '@/lib/attributes/form-values';

import { dateToZonedInput, zonedInputToOffsetIso } from '../../../_lib/wizard/zonedTime';
import type { StepDetail } from './participant-detail';
import { movedTextOf, type StepAction } from './step-actions';

// ── The kind of entry ────────────────────────────────────────────────────────

/** What a step asks for, and so what the dialog shows to enter. */
export type EntryKind = 'form' | 'account' | 'payment';

/** Null for the terms: nobody enters those for someone else. */
export function entryKindOf(step: Pick<StepDetail, 'type'>): EntryKind | null {
  switch (step.type) {
    case 'PARTICIPATION_FORM_STEP':
    case 'FORM_STEP':
      return 'form';
    case 'BANK_DETAIL_FORM_STEP':
      return 'account';
    case 'PRE_AUCTION_PAYMENT_STEP':
    case 'POST_AUCTION_PAYMENT_STEP':
      return 'payment';
    default:
      return null;
  }
}

// ── What an action is called ─────────────────────────────────────────────────

const COMPLETE_LABEL: Record<EntryKind, string> = {
  form: 'Fill in for them…',
  account: 'Choose their account…',
  payment: 'Record a payment…',
};

/** The words on the button of an action the auctioneer takes on a step. */
export function actLabelOf(action: StepAction, step: Pick<StepDetail, 'type'>): string {
  switch (action) {
    case 'complete':
      return COMPLETE_LABEL[entryKindOf(step) ?? 'form'];
    case 'change':
      return 'Change…';
    case 'skip':
      return 'Skip for them';
    case 'acceptLate':
      return 'Accept the payment';
    case 'declineLate':
      return 'Decline';
    case 'declareDefault':
      return 'End the auction…';
    case 'confirm':
      return 'Confirm';
    case 'reject':
      return 'Reject…';
  }
}

// ── What an action asks first ────────────────────────────────────────────────

export interface EntryDialogWords {
  title: string;
  description: string;
  saveLabel: string;
}

const COMPLETE_TITLE: Record<EntryKind, (step: string, who: string) => string> = {
  form: (step, who) => `Fill in “${step}” for ${who}`,
  account: (step, who) => `Choose the account of ${who} for “${step}”`,
  payment: () => 'Record a payment made outside the platform',
};

const COMPLETE_SAVE: Record<EntryKind, string> = {
  form: 'Complete step',
  account: 'Complete step',
  payment: 'Record payment',
};

/** The words of the dialog a step is completed or changed in. */
export function entryDialogOf(
  action: 'complete' | 'change',
  step: StepDetail,
  who: string,
): EntryDialogWords {
  const kind = entryKindOf(step) ?? 'form';
  const emailed = `${who} is emailed that it was done for them.`;

  if (action === 'change') {
    const counts =
      step.state === 'SUBMITTED'
        ? 'What you save replaces what was given, and the step is completed without a separate confirmation.'
        : 'What you save replaces what was given.';
    return {
      title: `Change “${step.name}” of ${who}`,
      description: `${counts} ${emailed}`,
      saveLabel: 'Save change',
    };
  }

  const forWhom = kind === 'payment' ? `For “${step.name}” of ${who}. ` : '';
  return {
    title: COMPLETE_TITLE[kind](step.name, who),
    description: `${forWhom}The step is completed at once, without a separate confirmation. ${emailed}`,
    saveLabel: COMPLETE_SAVE[kind],
  };
}

export interface ActQuestion {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'default' | 'destructive';
}

/** What completing a winner's step can do beyond the step. */
function settlesNote(step: StepDetail): string {
  return step.phase === 'POST_AUCTION' && step.mandatory !== false
    ? ' If it is the winner’s last mandatory step, the auction is settled.'
    : '';
}

/** The question before a step is skipped, or held money is taken or declined. */
export function actQuestionOf(
  action: 'skip' | 'acceptLate' | 'declineLate',
  step: StepDetail,
  who: string,
): ActQuestion {
  if (action === 'skip') {
    return {
      title: `Skip “${step.name}” for ${who}?`,
      description: `The step is optional. It can still be completed later, by you or by ${who} until its deadline. ${who} is emailed that it was skipped for them.`,
      confirmLabel: 'Skip step',
      tone: 'default',
    };
  }
  if (action === 'acceptLate') {
    return {
      title: `Accept the payment of ${who}?`,
      description: `The money then counts for “${step.name}”, and the step is completed.${settlesNote(step)}`,
      confirmLabel: 'Accept payment',
      tone: 'default',
    };
  }
  return {
    title: `Decline the payment of ${who}?`,
    description: `The money becomes a refund due in full at once, and “${step.name}” stays as it is. A declined payment can’t be accepted later.`,
    confirmLabel: 'Decline payment',
    tone: 'destructive',
  };
}

/** The question before an awarded auction is ended over a missed step. Final. */
export function defaultQuestionOf(
  step: StepDetail,
  who: string,
): { title: string; description: string } {
  return {
    title: 'End this auction as unfulfilled?',
    description: `${who} missed “${step.name}”. The award is withdrawn, what was awarded is released, and ${who} is emailed. An ended auction is never reopened.`,
  };
}

/**
 * What a missed step means for this auction, by what its setup chose. The step is named where
 * the sentence stands outside the step's own card.
 */
export function missedTextOf(auction: Pick<Auction, 'settings'>, stepName?: string): string {
  const step = stepName ? `“${stepName}”` : 'this step';
  const onMissed = auction.settings?.missedDeadlineAction;
  if (onMissed && nameOf(onMissed) === 'AWAIT_DECISION') {
    return `The winner missed ${step}, and the auction waits for a decision: record the step for them, or end the auction.`;
  }
  return `The winner missed ${step}: the auction ends as unfulfilled.`;
}

// ── A payment made outside the platform ──────────────────────────────────────

export const REFERENCE_MAX = 100;
export const MOST_RECEIPTS = 10;

/** A payment as it is typed: the time as the date-time field holds it, on the auction's clock. */
export interface PaymentTyped {
  reference: string;
  paidAt: string;
  receiptIds: string[];
}

/** What the payment dialog opens with: nothing, or for a change the payment as it was reported. */
export function paymentTypedOf(step: Pick<StepDetail, 'evidence'>, timeZone: string): PaymentTyped {
  const { evidence } = step;
  if (evidence?.type !== 'OFFLINE_PAYMENT') return { reference: '', paidAt: '', receiptIds: [] };
  return {
    reference: evidence.reference ?? '',
    paidAt: evidence.paidAt ? dateToZonedInput(new Date(evidence.paidAt), timeZone) : '',
    receiptIds: [...(evidence.receipts ?? [])],
  };
}

export type PaymentProblems = Partial<Record<'reference' | 'paidAt' | 'receiptBlobIds', string>>;

/** What is missing before a payment can be sent. Whether its time is in the future, the backend says. */
export function paymentProblemsOf(typed: PaymentTyped): PaymentProblems {
  const problems: PaymentProblems = {};
  const reference = typed.reference.trim();
  if (reference === '') {
    problems.reference =
      'Give the reference of the payment: the cheque, transfer or receipt number.';
  } else if (reference.length > REFERENCE_MAX) {
    problems.reference = `A reference has at most ${REFERENCE_MAX} characters.`;
  }
  if (typed.paidAt === '') problems.paidAt = 'Say when the payment was made.';
  if (typed.receiptIds.length > MOST_RECEIPTS) {
    problems.receiptBlobIds = `A payment has at most ${MOST_RECEIPTS} receipts.`;
  }
  return problems;
}

type PaymentStepType = 'PRE_AUCTION_PAYMENT_STEP' | 'POST_AUCTION_PAYMENT_STEP';

/** The payment as the backend takes it: the reference trimmed, the time as an instant. */
export function paymentEntryOf(
  step: Pick<StepDetail, 'stepId' | 'type'>,
  typed: PaymentTyped,
  timeZone: string,
): StepEntry {
  return {
    id: step.stepId,
    type: step.type as PaymentStepType,
    reference: typed.reference.trim(),
    paidAt: zonedInputToOffsetIso(typed.paidAt, timeZone) ?? typed.paidAt,
    receiptBlobIds: typed.receiptIds,
  };
}

// ── A form and an account ────────────────────────────────────────────────────

type FormStepType = 'PARTICIPATION_FORM_STEP' | 'FORM_STEP';

/** A form's answers as the backend takes them: what was left empty is left out. */
export function formEntryOf(
  step: Pick<StepDetail, 'stepId' | 'type'>,
  definitions: PropertyDefinition[],
  values: PropertyValues,
): StepEntry {
  return {
    id: step.stepId,
    type: step.type as FormStepType,
    answers: valuesToSend(definitions, values),
  };
}

export function accountEntryOf(step: Pick<StepDetail, 'stepId'>, bankDetailId: string): StepEntry {
  return { id: step.stepId, type: 'BANK_DETAIL_FORM_STEP', bankDetailId };
}

// ── Refusals ─────────────────────────────────────────────────────────────────

export type ActRefusal =
  /** What was entered was refused: each field says why, and the dialog stays. */
  | { kind: 'fields'; fields: Record<string, string>; text: string | null }
  /** Nothing entered is wrong, but it can't be saved as things stand: said in the dialog. */
  | { kind: 'blocked'; text: string }
  /** The step, the participant or the auction is no longer as the detail showed it. */
  | { kind: 'moved'; text: string };

/** A refusal in one sentence, for where no field shows its parts; null when it says nothing. */
export function refusalInOneSentence(refused: ActRefusal): string | null {
  if (refused.kind !== 'fields') return refused.text;
  const sentences = [refused.text, ...Object.values(refused.fields)].filter(Boolean);
  return sentences.length > 0 ? sentences.join(' ') : null;
}

/** The backend's sentence for these is said in the dialog as it is. */
const BLOCKED_AS_THE_BACKEND_SAYS = ['payment-awaits-earlier-steps'];

/** The backend's sentence for these names nothing the person can act on, so each is worded here. */
const BLOCKED_WORDED_HERE: Record<string, (who: string) => string> = {
  'blob-not-found': () =>
    'A receipt or a file of this entry is no longer among the step’s files. Remove it and upload it again.',
  'bank-detail-not-found': (who) =>
    `This account is no longer one of ${who}’s accounts. Choose another.`,
};

/** A form sent without one answer is refused at `answers`, which is no field of the form. */
const NO_ANSWER = 'Give at least one answer.';

function fieldsRefusalOf(problem: ApiProblem): ActRefusal | null {
  if (problem.violations.length === 0) return null;

  const { errors, withoutProperty } = propertyErrorsOf(problem.violations);
  const { answers, ...fields } = errors;
  const unplaced = withoutProperty.map((violation) => violation.message);
  if (answers) unplaced.unshift(NO_ANSWER);
  return { kind: 'fields', fields, text: unplaced.length > 0 ? unplaced.join(' ') : null };
}

/**
 * How a refused action on a step is said, or null for what the app says itself (no permission,
 * signed out) and for a failure nobody expected.
 */
export function actRefusalOf(error: unknown, who: string): ActRefusal | null {
  if (!isApiProblem(error)) return null;

  const atFields = fieldsRefusalOf(error);
  if (atFields) return atFields;

  const worded = BLOCKED_WORDED_HERE[error.code];
  if (worded) return { kind: 'blocked', text: worded(who) };
  if (BLOCKED_AS_THE_BACKEND_SAYS.includes(error.code)) {
    return { kind: 'blocked', text: error.detail };
  }

  const moved = movedTextOf(error, who);
  return moved === null ? null : { kind: 'moved', text: moved };
}
