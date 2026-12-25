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
  type WorkflowStep,
  type WorkflowStepInput,
} from '@oxneer/api';

import {
  headDraftsOf,
  headInputOf,
  headsProblemOf,
  newHeadDraft,
  nextKey,
  wholePriceHead,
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

/** A payment asked of the winner: the price, or a share of it, and what comes with it. */
export const WINNER_PAYMENT_STEP = 'POST_AUCTION_PAYMENT_STEP';

/** The kinds of step the screens can add, in the order the platform places them. */
export const STEP_KINDS = [
  TERMS_STEP,
  PARTICIPATION_FORM_STEP,
  CUSTOM_FORM_STEP,
  BANK_DETAILS_STEP,
  PAYMENT_STEP,
  WINNER_PAYMENT_STEP,
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** The kinds each phase takes. Terms and the participation form are before the auction only. */
const KINDS_OF_PHASE: Record<StepPhase, readonly StepKind[]> = {
  PRE_AUCTION: [
    TERMS_STEP,
    PARTICIPATION_FORM_STEP,
    CUSTOM_FORM_STEP,
    BANK_DETAILS_STEP,
    PAYMENT_STEP,
  ],
  POST_AUCTION: [CUSTOM_FORM_STEP, BANK_DETAILS_STEP, WINNER_PAYMENT_STEP],
};

/** A payment's type says its phase. */
export const isPaymentKind = (kind: StepKind): boolean =>
  kind === PAYMENT_STEP || kind === WINNER_PAYMENT_STEP;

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
  POST_AUCTION_PAYMENT_STEP: {
    name: 'Payment',
    description: 'Pay what is due after the award.',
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

/**
 * What a new payment asks for first. Before the auction a deposit, its refund terms preset.
 * After it the whole winning price; where the auction buys its winner is paid, so a fee.
 */
function firstHeadOf(kind: StepKind, key: string, direction: HeadContext['direction']): HeadDraft {
  if (kind === PAYMENT_STEP) return newHeadDraft('DEPOSIT', key);
  return direction === 'FORWARD' ? wholePriceHead(key) : newHeadDraft('FEE', key);
}

/** The key of a step made on the screen, before the phase's first save. */
export const nextDraftKey = (steps: readonly StepDraft[]): string => nextKey('draft-', steps);

/** A new step of a kind. `direction` is the auction's: it decides what a winner's payment asks for. */
export function newStepDraft(
  kind: StepKind,
  key: string,
  direction: HeadContext['direction'] = 'FORWARD',
): StepDraft {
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
    // A payment asks for something from the start.
    heads: isPaymentKind(kind) ? [firstHeadOf(kind, `${key}-head-1`, direction)] : [],
  };
}

/**
 * The kinds that can still be added to a phase, given the kinds the auction's steps already
 * have, in both phases: bank details are asked once in all.
 */
export function kindsStillToAdd(
  held: readonly string[],
  phase: StepPhase = 'PRE_AUCTION',
): StepKind[] {
  return KINDS_OF_PHASE[phase].filter(
    (kind) => !(TAKEN_ONCE.includes(kind) && held.includes(kind)),
  );
}

export type StepDraftField =
  'name' | 'description' | 'terms' | 'form' | 'mode' | 'heads' | 'deadline';

/**
 * What the rules of a step depend on besides the step: the phase it is asked in, and of its
 * auction which way it runs and its currency. The same a payment's heads depend on.
 */
export type StepRules = HeadContext;

const RULES_BEFORE_A_SALE: StepRules = {
  phase: 'PRE_AUCTION',
  direction: 'FORWARD',
  currency: 'INR',
};

/** What is wrong with a step: at its fields, or (`step`) with the step as a whole. */
export type StepProblems = Partial<Record<StepDraftField | 'step', string>>;

const NAME_NEEDED = 'Give the step a name.';
const TERMS_NEEDED = 'Terms and conditions need a text or an uploaded file';
const DESCRIPTION_KEPT = 'A saved description can be changed, but not removed.';
const FORM_NEEDED = 'Choose the form participants fill.';
// The backend's own sentence, so that a refusal reads the same wherever it is found.
const DEADLINE_NEEDED = 'After the auction a mandatory step and every payment need a deadline';
const PRICE_NEEDS_MANDATORY = 'Only a mandatory payment takes a share of the price.';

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
  rules: StepRules = RULES_BEFORE_A_SALE,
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
  const headsProblem = isPaymentKind(draft.kind) ? headsProblemOfStep(draft, rules) : null;
  if (headsProblem) problems.heads = headsProblem;
  if (needsDeadline(draft, rules.phase) && !hasDeadline(draft.deadline)) {
    problems.deadline = DEADLINE_NEEDED;
  }
  return problems;
}

/** What is wrong with a payment's heads: each for itself, then as the heads of this step. */
function headsProblemOfStep(draft: StepDraft, rules: StepRules): string | null {
  const ofHeads = headsProblemOf(draft.heads, rules);
  if (ofHeads) return ofHeads;
  return takesPriceShare(draft) && !draft.mandatory ? PRICE_NEEDS_MANDATORY : null;
}

/** A deadline of no time is no deadline: zero is refused, so none is sent. */
const hasDeadline = (deadline: string): boolean => secondsOf(deadline) > 0;

/**
 * Before the auction a step without a deadline of its own is due by the start. After it nothing
 * ends the wait, so what must be done, and every payment, says by when.
 */
/** The step as it is sent to be described, or null while the form itself finds it wrong. */
export function stepToDescribe(
  draft: StepDraft,
  phase: StepPhase,
  saved?: { description: string },
  rules?: StepRules,
): WorkflowStepInput | null {
  const problems = stepDraftProblemsOf(draft, saved, rules);
  return Object.keys(problems).length > 0 ? null : stepInputOf(draft, phase);
}

export const needsDeadline = (
  draft: Pick<StepDraft, 'kind' | 'mandatory'>,
  phase: StepPhase,
): boolean => phase === 'POST_AUCTION' && (draft.mandatory || isPaymentKind(draft.kind));

/** A payment that takes a share of the price is mandatory: the sale depends on it. */
export const takesPriceShare = (draft: Pick<StepDraft, 'heads'>): boolean =>
  draft.heads.some((head) => head.type === 'PRICE');

/** The step with some of it changed. Heads that take a share of the price make it mandatory. */
export function stepWithChange(draft: StepDraft, change: Partial<StepDraft>): StepDraft {
  const changed = { ...draft, ...change };
  return takesPriceShare(changed) ? { ...changed, mandatory: true } : changed;
}

/** Who does the steps of a phase, and what the screen says while it has none. */
export const PHASE_WORDS: Record<StepPhase, { who: string; noSteps: string }> = {
  PRE_AUCTION: { who: 'Participants', noSteps: 'No steps: participants join directly.' },
  POST_AUCTION: {
    who: 'The winner',
    noSteps: 'No steps: nothing is asked of the winner on the platform.',
  },
};

/** A step as it is sent. No order goes with it: the platform places each kind. */
export function stepInputOf(draft: StepDraft, phase: StepPhase): WorkflowStepInput {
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
  if (draft.kind === PAYMENT_STEP || draft.kind === WINNER_PAYMENT_STEP) {
    // Its type says the phase, and the phase which outcomes its heads answer.
    const ofPayment = draft.kind === PAYMENT_STEP ? 'PRE_AUCTION' : 'POST_AUCTION';
    return {
      type: draft.kind,
      ...common,
      mode: draft.mode,
      heads: draft.heads.map((head) => headInputOf(head, ofPayment)),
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

// ---------- a refused first save of a phase, as far as it is about its steps

/** Refusals of a phase's first save about its steps as a whole, each in the backend's sentence. */
const SENT_STEPS_REFUSALS = [
  'workflow-step-already-exists',
  'managed-type-not-found',
  'managed-type-revision-not-found',
  'managed-type-kind-mismatch',
  'managed-type-deleted',
  'payment-head-amount-too-precise',
  'payment-head-forward-only',
  'price-heads-above-full-price',
];

const TERMS_DOCUMENT_GONE =
  'The uploaded document of the terms is no longer there: open the step and upload it again.';

const SENT_STEP_PROPERTY = /^steps\[(\d+)\]/;

/** What a refused first save says about the steps it sent as a whole, or null. */
export function sentStepsRefusalOf(error: unknown): string | null {
  if (!isApiProblem(error)) return null;
  if (SENT_STEPS_REFUSALS.includes(error.code)) return error.detail;
  // The only file a first save names is the document of the terms.
  return error.is('blob-not-found') ? TERMS_DOCUMENT_GONE : null;
}

/**
 * What a refused property of a first save says about its steps, or null when it is not theirs.
 * A step is named by its place in what was sent: the message says its name.
 */
export function sentStepProblemOf(
  property: string,
  message: string,
  sent: readonly StepDraft[],
): string | null {
  const ofStep = SENT_STEP_PROPERTY.exec(property);
  if (!ofStep) return property === 'steps' ? message : null;
  const name = sent[Number(ofStep[1])]?.name;
  return name ? `${name}: ${message}` : message;
}

/** A step a first save just sent, as a line shows it until the auction is read again. */
export function lineOfSentStep(step: StepDraft): SavedStep {
  return {
    id: step.key,
    type: step.kind,
    kindLabel: stepKindLabel(step.kind),
    name: step.name.trim(),
    mandatory: step.mandatory,
    deadline: step.deadline,
    participantOnly: false,
    draft: null,
  };
}

// ---------- a refused change of one step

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
const HEADS_REFUSALS = [
  'payment-head-amount-too-precise',
  'payment-head-forward-only',
  'price-heads-above-full-price',
];

/** The rules of a payment's heads taken together, which the backend names on the step. */
const HEADS_RULES = [
  'noAwardAnswered',
  'withoutPriceHeads',
  'baseHeadsOfStep',
  'headNamesUnique',
  // Of a winner's payment: nothing is answered for no award or counted towards the price, and
  // a share of the price makes the payment mandatory.
  'withoutNoAwardAnswers',
  'withoutCredit',
  'priceHeadsMandatory',
];

const DOCUMENT_GONE = 'The uploaded document is no longer there: upload it again.';

const FIELD_OF_PROPERTY: Record<string, StepDraftField> = {
  name: 'name',
  description: 'description',
  deadline: 'deadline',
  postAuctionDeadlineGiven: 'deadline',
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
