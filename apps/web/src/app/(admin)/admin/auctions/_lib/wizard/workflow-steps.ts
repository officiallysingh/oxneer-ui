/**
 * The steps a participant completes: before the auction to take part, after it to settle
 * (setup.md, "Steps"). A step that is not saved yet is a draft the screen holds; the first save of
 * its phase sends the drafts together. The platform orders the steps itself, by their kind.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type Labelled,
  type PaymentHead,
  type PaymentModeName,
  type PreAuctionStepInput,
  type WorkflowStep,
} from '@oxneer/api';

import {
  headDraftsOf,
  headInputOf,
  headsProblemOf,
  newHeadDraft,
  type HeadContext,
  type HeadDraft,
} from './payment-heads';
import { secondsOf, timeWords } from './rule-words';

export type StepPhase = 'PRE_AUCTION' | 'POST_AUCTION';

export const TERMS_STEP = 'TNC_FORM_STEP';
export const PARTICIPATION_FORM_STEP = 'PARTICIPATION_FORM_STEP';
export const CUSTOM_FORM_STEP = 'FORM_STEP';
export const BANK_DETAILS_STEP = 'BANK_DETAIL_FORM_STEP';
/** A payment asked before the auction: a deposit or a fee to take part. */
export const PAYMENT_STEP = 'PRE_AUCTION_PAYMENT_STEP';

/** The kinds of step the screen can add, in the order the platform places them. */
export const STEP_KINDS = [
  TERMS_STEP,
  PARTICIPATION_FORM_STEP,
  CUSTOM_FORM_STEP,
  BANK_DETAILS_STEP,
  PAYMENT_STEP,
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** The kinds that ask a participant to fill a form made under Metadata. */
export const isFormKind = (kind: StepKind): boolean =>
  kind === PARTICIPATION_FORM_STEP || kind === CUSTOM_FORM_STEP;

/** Every kind the backend has, as the screen names it: a saved step may be of any. */
const LABEL_OF_TYPE: Record<string, string> = {
  TNC_FORM_STEP: 'Terms and conditions',
  PARTICIPATION_FORM_STEP: 'Participation form',
  FORM_STEP: 'Custom form',
  BANK_DETAIL_FORM_STEP: 'Bank details',
  PRE_AUCTION_PAYMENT_STEP: 'Payment',
  POST_AUCTION_PAYMENT_STEP: 'Payment',
};

const isStepKind = (type: string): type is StepKind =>
  (STEP_KINDS as readonly string[]).includes(type);

export const stepKindLabel = (type: string): string => LABEL_OF_TYPE[type] ?? type;

/** An auction takes one step of each of these kinds; a custom form and a payment any number. */
const TAKEN_ONCE: readonly StepKind[] = [TERMS_STEP, PARTICIPATION_FORM_STEP, BANK_DETAILS_STEP];

/**
 * What a participant reads on a new step. The backend's own default is the name of the step's
 * type ("TnC Form Step"), so the screen always sends a name.
 */
const PRESET: Record<StepKind, { name: string; description: string }> = {
  TNC_FORM_STEP: {
    name: 'Terms and conditions',
    description: 'Read and accept the terms and conditions of this auction.',
  },
  PARTICIPATION_FORM_STEP: {
    name: 'Participation form',
    description: 'Fill in the form to take part in this auction.',
  },
  FORM_STEP: {
    name: 'Additional details',
    description: 'Fill in the form.',
  },
  BANK_DETAIL_FORM_STEP: {
    name: 'Bank details',
    description: 'Choose the bank account refunds are paid to.',
  },
  PRE_AUCTION_PAYMENT_STEP: {
    name: 'Payment',
    description: 'Pay to take part in this auction.',
  },
};

/** A step as its editor holds it, before it is saved. */
export interface StepDraft {
  /** Tells the drafts of a screen apart. Never sent. */
  key: string;
  kind: StepKind;
  name: string;
  description: string;
  mandatory: boolean;
  /** How long before the start (after the award) the step is due; empty for no deadline of its own. */
  deadline: string;
  /** How the terms are given: typed here, or as an uploaded document. Used by a terms step only. */
  termsAs: TermsSource;
  /** The terms, written in the step. Sent when they are given as a text. */
  tncText: string;
  /** The uploaded document of the terms; empty for none. Sent when they are given as a document. */
  tncBlobId: string;
  /** The form a form step asks for; empty until one is chosen. */
  typeId: string;
  /** The version of that form the step keeps; 0 until a form is chosen. */
  revision: number;
  /** The auctioneer approves each entry. Used by the participation form only. */
  manualApproval: boolean;
  /** How a payment is made. Used by a payment only. */
  mode: PaymentModeName;
  /** What a payment asks for; the amount due is their sum. Empty for every other kind. */
  heads: HeadDraft[];
}

export type TermsSource = 'TEXT' | 'DOCUMENT';

export function newStepDraft(kind: StepKind, key: string): StepDraft {
  return {
    key,
    kind,
    ...PRESET[kind],
    mandatory: true,
    deadline: '',
    termsAs: 'TEXT',
    tncText: '',
    tncBlobId: '',
    typeId: '',
    revision: 0,
    manualApproval: false,
    mode: 'ONLINE',
    // A payment asks for something: it starts with a deposit, its refund terms preset.
    heads: kind === PAYMENT_STEP ? [newHeadDraft('DEPOSIT', `${key}-head-1`)] : [],
  };
}

/** The kinds that can still be added, given the kinds the auction's steps already have. */
export function kindsStillToAdd(held: readonly string[]): StepKind[] {
  return STEP_KINDS.filter((kind) => !(TAKEN_ONCE.includes(kind) && held.includes(kind)));
}

export type StepDraftField =
  'name' | 'description' | 'terms' | 'form' | 'mode' | 'heads' | 'deadline';

/** What the rules of a step take from its auction: which way it runs, and its currency. */
export type StepRules = Pick<HeadContext, 'direction' | 'currency'>;

/** A payment asked on this screen is one before the auction. */
export const headContextOf = (rules: StepRules): HeadContext => ({
  phase: 'PRE_AUCTION',
  ...rules,
});

/** What is wrong with a step: at its fields, or (`step`) with the step as a whole. */
export type StepProblems = Partial<Record<StepDraftField | 'step', string>>;

const NAME_NEEDED = 'Give the step a name.';
const TERMS_NEEDED = 'Terms and conditions need a text or an uploaded file';
const DESCRIPTION_KEPT = 'A saved description can be changed, but not removed.';
const FORM_NEEDED = 'Choose the form participants fill.';

/** A rich text editor left empty still holds its tags. */
function hasText(html: string): boolean {
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim() !== ''
  );
}

function hasTerms(draft: StepDraft): boolean {
  return draft.termsAs === 'DOCUMENT' ? draft.tncBlobId !== '' : hasText(draft.tncText);
}

/**
 * What is wrong with a step, each problem at its field. Empty: nothing. `saved` is the step as
 * the auction holds it: a change that leaves its description out keeps the old one, so the
 * screen does not offer to empty it.
 */
export function stepDraftProblemsOf(
  draft: StepDraft,
  saved?: { description: string },
  rules: StepRules = { direction: 'FORWARD', currency: 'INR' },
): StepProblems {
  const problems: StepProblems = {};
  if (draft.name.trim() === '') problems.name = NAME_NEEDED;
  if (saved?.description && draft.description.trim() === '') {
    problems.description = DESCRIPTION_KEPT;
  }
  if (draft.kind === TERMS_STEP && !hasTerms(draft)) problems.terms = TERMS_NEEDED;
  if (isFormKind(draft.kind) && (draft.typeId === '' || draft.revision < 1)) {
    problems.form = FORM_NEEDED;
  }
  const headsProblem =
    draft.kind === PAYMENT_STEP ? headsProblemOf(draft.heads, headContextOf(rules)) : null;
  if (headsProblem) problems.heads = headsProblem;
  return problems;
}

/** A deadline of no time is no deadline: zero is refused, so none is sent. */
const hasDeadline = (deadline: string): boolean => secondsOf(deadline) > 0;

/** A step as it is sent. No order goes with it: the platform places each kind. */
export function stepInputOf(draft: StepDraft, phase: StepPhase): PreAuctionStepInput {
  const description = draft.description.trim();
  const common = {
    name: draft.name.trim(),
    ...(description ? { description } : {}),
    mandatory: draft.mandatory,
    ...(hasDeadline(draft.deadline) ? { deadline: draft.deadline } : {}),
  };
  if (draft.kind === TERMS_STEP) {
    // Terms are before the auction only and carry no phase. A step saved with a text and no
    // document gives up the document it held, and the other way round.
    return draft.termsAs === 'DOCUMENT'
      ? { type: TERMS_STEP, ...common, tncBlobId: draft.tncBlobId }
      : { type: TERMS_STEP, ...common, tncText: draft.tncText };
  }
  const form = { typeId: draft.typeId, revision: draft.revision };
  if (draft.kind === PARTICIPATION_FORM_STEP) {
    // The participation form is before the auction only, as the terms are.
    return {
      type: PARTICIPATION_FORM_STEP,
      ...common,
      ...form,
      manualApproval: draft.manualApproval,
    };
  }
  if (draft.kind === CUSTOM_FORM_STEP) return { type: CUSTOM_FORM_STEP, phase, ...common, ...form };
  if (draft.kind === PAYMENT_STEP) {
    // Its type says the phase: a payment before the auction.
    return {
      type: PAYMENT_STEP,
      ...common,
      mode: draft.mode,
      heads: draft.heads.map((head) => headInputOf(head, 'PRE_AUCTION')),
    };
  }
  return { type: BANK_DETAILS_STEP, phase, ...common };
}

/** What a saved step's editor starts from. Null for a kind the screen has no editor for. */
export function stepDraftOf(step: WorkflowStep): StepDraft | null {
  const type = step.type ? nameOf(step.type) : '';
  if (!step.id || !isStepKind(type)) return null;
  // What only some kinds carry: the terms' text or document, a form step's form.
  const terms = step as { tncText?: string | null; tncBlobId?: string | null };
  const form = step as {
    typeId?: string | null;
    revision?: number | null;
    manualApproval?: boolean | null;
  };
  const payment = step as { mode?: Labelled<PaymentModeName> | null; heads?: PaymentHead[] | null };
  return {
    key: step.id,
    kind: type,
    name: step.name ?? '',
    description: step.description ?? '',
    mandatory: step.mandatory !== false,
    deadline: step.deadline ?? '',
    termsAs: terms.tncBlobId ? 'DOCUMENT' : 'TEXT',
    tncText: terms.tncText ?? '',
    tncBlobId: terms.tncBlobId ?? '',
    typeId: form.typeId ?? '',
    revision: form.revision ?? 0,
    manualApproval: form.manualApproval === true,
    mode: payment.mode ? nameOf(payment.mode) : 'ONLINE',
    heads: headDraftsOf(payment.heads ?? []),
  };
}

/** The refusals about a step as a whole, said in the backend's sentence. */
const STEP_REFUSALS = [
  'workflow-step-already-exists',
  'workflow-step-not-found',
  'step-update-type-mismatch',
  'workflow-step-phase-not-updatable',
];

/** The refusals about the form a step names, said at the form in the backend's sentence. */
const FORM_REFUSALS = [
  'managed-type-not-found',
  'managed-type-revision-not-found',
  'managed-type-kind-mismatch',
  'managed-type-deleted',
];

/** The refusals about a payment's heads, said at the heads in the backend's sentence. */
const HEADS_REFUSALS = ['payment-head-amount-too-precise', 'payment-head-forward-only'];

/** The rules of a payment's heads taken together, which the backend names on the step. */
const HEADS_RULES = ['noAwardAnswered', 'withoutPriceHeads', 'baseHeadsOfStep', 'headNamesUnique'];

const DOCUMENT_GONE = 'The uploaded document is no longer there: upload it again.';

const FIELD_OF_PROPERTY: Record<string, StepDraftField> = {
  name: 'name',
  description: 'description',
  deadline: 'deadline',
  textOrFileGiven: 'terms',
  tncText: 'terms',
  tncBlobId: 'terms',
  typeId: 'form',
  revision: 'form',
  manualApproval: 'form',
  mode: 'mode',
};

/** A refused head is named by its rule (`heads[].basisOfType`), never by its place among the heads. */
function fieldOfProperty(property: string): StepDraftField | undefined {
  if (property.startsWith('heads') || HEADS_RULES.includes(property)) return 'heads';
  return FIELD_OF_PROPERTY[property];
}

/**
 * What a refused change of one step says, to be shown in its editor: each refused property at
 * its field. Null when the refusal is not about the step.
 */
export function stepProblemsOf(error: unknown): StepProblems | null {
  if (!isApiProblem(error)) return null;
  if (STEP_REFUSALS.includes(error.code)) return { step: error.detail };
  if (FORM_REFUSALS.includes(error.code)) return { form: error.detail };
  if (HEADS_REFUSALS.includes(error.code)) return { heads: error.detail };
  // An upload no step took is cleared away about an hour later.
  if (error.is('blob-not-found')) return { terms: DOCUMENT_GONE };
  const problems: StepProblems = {};
  for (const violation of error.violations) {
    const field = fieldOfProperty(violation.field ?? '');
    // Several rules can be broken at one field: each is said.
    if (field) problems[field] = [problems[field], violation.message].filter(Boolean).join(' ');
  }
  return Object.keys(problems).length > 0 ? problems : null;
}

const DUE_WITHOUT_DEADLINE: Record<StepPhase, string> = {
  PRE_AUCTION: 'by the start',
  POST_AUCTION: 'no deadline of its own',
};
const DEADLINE_COUNTS: Record<StepPhase, string> = {
  PRE_AUCTION: 'before the start',
  POST_AUCTION: 'after the award',
};

/** "Mandatory · due 24 hours before the start". */
export function stepLine(step: { mandatory: boolean; deadline: string }, phase: StepPhase): string {
  const due = hasDeadline(step.deadline)
    ? `due ${timeWords(secondsOf(step.deadline))} ${DEADLINE_COUNTS[phase]}`
    : DUE_WITHOUT_DEADLINE[phase];
  return `${step.mandatory ? 'Mandatory' : 'Optional'} · ${due}`;
}

/** A step the auction has saved, as a line of the screen shows it. */
export interface SavedStep {
  id: string;
  /** The name of its type, whatever kind it is. */
  type: string;
  kindLabel: string;
  name: string;
  mandatory: boolean;
  /** Empty for a step without a deadline of its own. */
  deadline: string;
  /** Only the participant does this step: the auctioneer can't complete or skip it for them. */
  participantOnly: boolean;
  /** What its editor starts from; null for a kind the screen can't change yet. */
  draft: StepDraft | null;
}

/** The kinds of every step the auction holds, before and after it. */
export function heldKindsOf(auction: Auction): string[] {
  const kinds = (auction.workflow ?? []).map((step) => (step.type ? nameOf(step.type) : ''));
  return [...new Set(kinds)].sort();
}

/** The auction's saved steps of one phase, in the platform's order. */
export function savedStepsOf(auction: Auction, phase: StepPhase): SavedStep[] {
  return (auction.workflow ?? [])
    .filter((step) => step.id && step.phase && nameOf(step.phase) === phase)
    .sort((one, other) => (one.order ?? 0) - (other.order ?? 0))
    .map((step) => {
      const type = step.type ? nameOf(step.type) : '';
      return {
        id: step.id ?? '',
        type,
        kindLabel: stepKindLabel(type),
        name: step.name ?? stepKindLabel(type),
        mandatory: step.mandatory !== false,
        deadline: step.deadline ?? '',
        participantOnly: step.participantOnly === true,
        draft: stepDraftOf(step),
      };
    });
}
