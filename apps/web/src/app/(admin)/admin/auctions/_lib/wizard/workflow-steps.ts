/**
 * The steps a participant completes: before the auction to take part, after it to settle
 * (setup.md, "Steps"). A step that is not saved yet is a draft the screen holds; the first save of
 * its phase sends the drafts together. The platform orders the steps itself, by their kind.
 */
import { nameOf, type Auction, type PreAuctionStepInput } from '@oxneer/api';

import { secondsOf, timeWords } from './rule-words';

export type StepPhase = 'PRE_AUCTION' | 'POST_AUCTION';

export const TERMS_STEP = 'TNC_FORM_STEP';
export const BANK_DETAILS_STEP = 'BANK_DETAIL_FORM_STEP';

/** The kinds of step the screen can add, in the order the platform places them. */
export const STEP_KINDS = [TERMS_STEP, BANK_DETAILS_STEP] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** Every kind the backend has, as the screen names it: a saved step may be of any. */
const LABEL_OF_TYPE: Record<string, string> = {
  TNC_FORM_STEP: 'Terms and conditions',
  PARTICIPATION_FORM_STEP: 'Participation form',
  FORM_STEP: 'Custom form',
  BANK_DETAIL_FORM_STEP: 'Bank details',
  PRE_AUCTION_PAYMENT_STEP: 'Payment',
  POST_AUCTION_PAYMENT_STEP: 'Payment',
};

export const stepKindLabel = (type: string): string => LABEL_OF_TYPE[type] ?? type;

/** An auction takes one step of each of these kinds. */
const TAKEN_ONCE: readonly StepKind[] = [TERMS_STEP, BANK_DETAILS_STEP];

/**
 * What a participant reads on a new step. The backend's own default is the name of the step's
 * type ("TnC Form Step"), so the screen always sends a name.
 */
const PRESET: Record<StepKind, { name: string; description: string }> = {
  TNC_FORM_STEP: {
    name: 'Terms and conditions',
    description: 'Read and accept the terms and conditions of this auction.',
  },
  BANK_DETAIL_FORM_STEP: {
    name: 'Bank details',
    description: 'Choose the bank account refunds are paid to.',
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
  /** The terms, written in the step. Used by a terms step only. */
  tncText: string;
}

export function newStepDraft(kind: StepKind, key: string): StepDraft {
  return { key, kind, ...PRESET[kind], mandatory: true, deadline: '', tncText: '' };
}

/** The kinds that can still be added, given the kinds the auction's steps already have. */
export function kindsStillToAdd(held: readonly string[]): StepKind[] {
  return STEP_KINDS.filter((kind) => !(TAKEN_ONCE.includes(kind) && held.includes(kind)));
}

export type StepDraftField = 'name' | 'tncText';

const NAME_NEEDED = 'Give the step a name.';
const TERMS_NEEDED = 'Terms and conditions need a text or an uploaded file';

/** A rich text editor left empty still holds its tags. */
function hasText(html: string): boolean {
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim() !== ''
  );
}

/** What is wrong with a step, each problem at its field. Empty: nothing. */
export function stepDraftProblemsOf(draft: StepDraft): Partial<Record<StepDraftField, string>> {
  const problems: Partial<Record<StepDraftField, string>> = {};
  if (draft.name.trim() === '') problems.name = NAME_NEEDED;
  if (draft.kind === TERMS_STEP && !hasText(draft.tncText)) problems.tncText = TERMS_NEEDED;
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
  // Terms are before the auction only and carry no phase.
  if (draft.kind === TERMS_STEP) return { type: TERMS_STEP, ...common, tncText: draft.tncText };
  return { type: BANK_DETAILS_STEP, phase, ...common };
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
      };
    });
}
