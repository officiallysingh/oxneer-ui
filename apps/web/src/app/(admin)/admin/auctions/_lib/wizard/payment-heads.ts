/**
 * The heads of a payment step (setup.md, "Payment heads"; brief B4): what each part is, how its
 * amount is read and what happens to it at each outcome. The backend has no defaults for the
 * refund terms, so the screen presets them. Which type takes which basis and answers which
 * outcomes is the backend's table; it is kept here so that a head can't be put together wrongly,
 * because a refusal names the rule but not the head (BF-20-23).
 */
import {
  nameOf,
  type PaymentHead,
  type PaymentHeadBasisName,
  type PaymentHeadInput,
  type PaymentHeadTypeName,
  type RefundOutcome,
  type RefundabilityName,
} from '@oxneer/api';

import { currencyDecimals, fitsCurrency } from '@/lib/format/money';

export type PaymentPhase = 'PRE_AUCTION' | 'POST_AUCTION';

/** What the rules of a head depend on besides the head itself. */
export interface HeadContext {
  phase: PaymentPhase;
  direction: 'FORWARD' | 'REVERSE';
  /** The auction's currency: an amount takes no more decimals than it has. */
  currency: string;
}

/** A head while it is edited: its value as typed, and an answer kept for every outcome. */
export interface HeadDraft {
  /** Tells the heads of one editor apart; never sent. */
  key: string;
  name: string;
  description: string;
  type: PaymentHeadTypeName;
  basis: PaymentHeadBasisName;
  value: string;
  /** The name of the head a percentage of another head is taken of; empty for none. */
  baseHead: string;
  /** Only the outcomes the head's type answers in its phase are sent. */
  refundTerms: Record<RefundOutcome, RefundabilityName>;
}

export const HEAD_TYPE_LABELS: Record<PaymentHeadTypeName, string> = {
  DEPOSIT: 'Deposit',
  PRICE: 'Share of the price',
  FEE: 'Fee',
  TAX: 'Tax',
};

/** What a head of each type is typically called and for: shown in its empty fields. */
export const HEAD_EXAMPLES: Record<PaymentHeadTypeName, { name: string; description: string }> = {
  DEPOSIT: { name: 'EMD', description: 'Earnest money deposit' },
  PRICE: { name: 'Price', description: 'The winning price' },
  FEE: { name: 'Participation fee', description: 'For taking part' },
  TAX: { name: 'GST', description: 'GST on the fee' },
};

export const BASIS_LABELS: Record<PaymentHeadBasisName, string> = {
  FIXED_AMOUNT: 'Fixed amount',
  PERCENTAGE_OF_PRICE: '% of the price',
  PERCENTAGE_OF_HEAD: '% of another head',
};

export const OUTCOME_WORDS: Record<RefundOutcome, { label: string; hint: string }> = {
  noAward: { label: 'No award', hint: 'The payer ends without an award, not by their fault.' },
  settlement: { label: 'Settlement', hint: 'The winner completes the sale.' },
  unfulfilment: { label: 'Unfulfilment', hint: 'The winner defaults.' },
};

export const REFUNDABILITY_LABELS: Record<RefundabilityName, string> = {
  REFUNDABLE: 'Refundable',
  NON_REFUNDABLE: 'Non-refundable',
  CREDITED: 'Counted towards the price',
};

/** What "the price" of a percentage is, in each phase. */
export const PRICE_MEANT: Record<PaymentPhase, string> = {
  PRE_AUCTION: 'Before the auction the price is the opening price.',
  POST_AUCTION: 'After the auction the price is the winning price.',
};

/**
 * The types a head can be. A share of the price is paid by the winner of an auction that sells:
 * so only after the auction, and not where the auction buys and its winner is paid.
 */
export function headTypesOf({
  phase,
  direction,
}: Pick<HeadContext, 'phase' | 'direction'>): PaymentHeadTypeName[] {
  const takesPrice = phase === 'POST_AUCTION' && direction === 'FORWARD';
  return takesPrice ? ['DEPOSIT', 'PRICE', 'FEE', 'TAX'] : ['DEPOSIT', 'FEE', 'TAX'];
}

const BASES: Record<PaymentHeadTypeName, PaymentHeadBasisName[]> = {
  DEPOSIT: ['FIXED_AMOUNT', 'PERCENTAGE_OF_PRICE'],
  FEE: ['FIXED_AMOUNT', 'PERCENTAGE_OF_PRICE'],
  PRICE: ['PERCENTAGE_OF_PRICE'],
  TAX: ['PERCENTAGE_OF_HEAD'],
};

/** How the value of a head of this type can be read. */
export const basesOf = (type: PaymentHeadTypeName): PaymentHeadBasisName[] => BASES[type];

/** The outcomes a head of this type answers: a tax none, it follows its head. */
export function outcomesOf(type: PaymentHeadTypeName, phase: PaymentPhase): RefundOutcome[] {
  if (type === 'TAX') return [];
  if (type === 'PRICE') return ['unfulfilment'];
  // Without an award nothing is asked after the auction.
  return phase === 'PRE_AUCTION'
    ? ['noAward', 'settlement', 'unfulfilment']
    : ['settlement', 'unfulfilment'];
}

/** What can happen to the amount at an outcome. */
export function answersOf(
  type: PaymentHeadTypeName,
  outcome: RefundOutcome,
  context: Pick<HeadContext, 'phase' | 'direction'>,
): RefundabilityName[] {
  // Counted towards the price: what a winner already paid as a deposit, which only a sale has.
  const canBeCredited =
    type === 'DEPOSIT' &&
    outcome === 'settlement' &&
    context.phase === 'PRE_AUCTION' &&
    context.direction === 'FORWARD';
  return canBeCredited
    ? ['REFUNDABLE', 'NON_REFUNDABLE', 'CREDITED']
    : ['REFUNDABLE', 'NON_REFUNDABLE'];
}

const KEPT = {
  noAward: 'NON_REFUNDABLE',
  settlement: 'NON_REFUNDABLE',
  unfulfilment: 'NON_REFUNDABLE',
} as const;

/**
 * The refund terms a new head starts with: a deposit goes back unless the winner defaults, and
 * the price a winner paid goes back when the sale falls through (the guide's own example).
 */
const PRESET_TERMS: Record<PaymentHeadTypeName, Record<RefundOutcome, RefundabilityName>> = {
  DEPOSIT: { noAward: 'REFUNDABLE', settlement: 'REFUNDABLE', unfulfilment: 'NON_REFUNDABLE' },
  FEE: KEPT,
  PRICE: { ...KEPT, unfulfilment: 'REFUNDABLE' },
  TAX: KEPT,
};

/**
 * A key none of these has yet: the highest number behind the prefix, and one more. Counted from
 * what is held, not from how often something was added, so that it holds across every time the
 * editor is opened.
 */
export function nextKey(prefix: string, held: readonly { key: string }[]): string {
  const numbers = held
    .filter((one) => one.key.startsWith(prefix))
    .map((one) => Number(one.key.slice(prefix.length)))
    .filter(Number.isInteger);
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}

/** The key of a head added to a step on the screen. */
export const nextHeadKey = (stepKey: string, heads: readonly HeadDraft[]): string =>
  nextKey(`${stepKey}-added-`, heads);

export function newHeadDraft(type: PaymentHeadTypeName, key: string): HeadDraft {
  return {
    key,
    name: '',
    description: '',
    type,
    basis: BASES[type][0] ?? 'FIXED_AMOUNT',
    value: '',
    baseHead: '',
    refundTerms: { ...PRESET_TERMS[type] },
  };
}

/** What a winner's payment starts with where the auction sells: the whole winning price. */
export function wholePriceHead(key: string): HeadDraft {
  return {
    ...newHeadDraft('PRICE', key),
    name: 'Winning amount',
    description: 'The price of the winning bid',
    value: '100',
  };
}

/** The head as another type: its words stay, its basis and refund terms become that type's. */
export function headOfType(head: HeadDraft, type: PaymentHeadTypeName): HeadDraft {
  const basis = BASES[type].includes(head.basis) ? head.basis : (BASES[type][0] ?? head.basis);
  return {
    ...head,
    type,
    basis,
    baseHead: basis === 'PERCENTAGE_OF_HEAD' ? head.baseHead : '',
    refundTerms: { ...PRESET_TERMS[type] },
  };
}

export type HeadField = 'name' | 'description' | 'value' | 'baseHead';
export type HeadProblems = Partial<Record<HeadField, string>>;

const sameName = (one: string, other: string): boolean =>
  one.trim().toLowerCase() === other.trim().toLowerCase();

function valueProblemOf(head: HeadDraft, currency: string): string | null {
  const typed = head.value.trim();
  const value = Number(typed);
  const isAmount = head.basis === 'FIXED_AMOUNT';
  if (typed === '' || Number.isNaN(value)) {
    return isAmount ? 'Enter the amount.' : 'Enter the percentage.';
  }
  if (head.type === 'PRICE' && (value <= 0 || value > 100)) {
    return 'A share of the price is more than 0 and at most 100.';
  }
  if (value < 0) return isAmount ? 'An amount is 0 or more.' : 'A percentage is 0 or more.';
  if (isAmount && !fitsCurrency(typed, currency)) {
    return `An amount in ${currency} has at most ${currencyDecimals(currency)} decimals.`;
  }
  return null;
}

/** What is wrong with one head among the heads of its payment, by field. */
export function headProblemsOf(
  head: HeadDraft,
  heads: readonly HeadDraft[],
  context: HeadContext,
): HeadProblems {
  const problems: HeadProblems = {};
  const others = heads.filter((other) => other.key !== head.key);

  if (head.name.trim() === '') problems.name = 'Give the head a name.';
  else if (others.some((other) => sameName(other.name, head.name))) {
    problems.name = 'Each head needs a name of its own.';
  }
  if (head.description.trim() === '') problems.description = 'Say what it is for.';

  const valueProblem = valueProblemOf(head, context.currency);
  if (valueProblem) problems.value = valueProblem;

  const namesAnother = others.some((other) => other.name.trim() === head.baseHead.trim());
  if (head.basis === 'PERCENTAGE_OF_HEAD') {
    if (head.baseHead.trim() === '' || !namesAnother) {
      problems.baseHead = 'Choose the head this is a percentage of.';
    } else if (isTakenInCircle(head, heads)) {
      problems.baseHead = `${head.baseHead.trim()} is itself taken of ${head.name.trim()}. Choose a head with an amount of its own.`;
    }
  }
  return problems;
}

/**
 * Whether the chain of "a percentage of" that starts at this head comes back to it: such heads
 * have no amount, and the backend refuses the step.
 */
function isTakenInCircle(head: HeadDraft, heads: readonly HeadDraft[]): boolean {
  const baseOf = (one: HeadDraft): HeadDraft | undefined =>
    one.basis === 'PERCENTAGE_OF_HEAD'
      ? heads.find((other) => other.key !== one.key && other.name.trim() === one.baseHead.trim())
      : undefined;
  const seen = new Set<string>([head.key]);
  for (let base = baseOf(head); base; base = baseOf(base)) {
    if (base.key === head.key) return true;
    // A circle further along that this head is not part of is said at the heads in it.
    if (seen.has(base.key)) return false;
    seen.add(base.key);
  }
  return false;
}

/** What is wrong with the heads as a whole, or null. Each head says its own at its fields. */
export function headsProblemOf(heads: readonly HeadDraft[], context: HeadContext): string | null {
  if (heads.length === 0) return 'A payment asks for at least one head.';
  const isWhole = (head: HeadDraft) =>
    Object.keys(headProblemsOf(head, heads, context)).length === 0;
  return heads.every(isWhole) ? null : 'Check the heads of the payment.';
}

/** The head as a request sends it: the outcomes its type answers, and a base head only for a percentage of one. */
export function headInputOf(head: HeadDraft, phase: PaymentPhase): PaymentHeadInput {
  const outcomes = outcomesOf(head.type, phase);
  const refundTerms = Object.fromEntries(
    outcomes.map((outcome) => [outcome, head.refundTerms[outcome]]),
  );
  return {
    name: head.name.trim(),
    description: head.description.trim(),
    type: head.type,
    basis: head.basis,
    value: Number(head.value),
    ...(head.basis === 'PERCENTAGE_OF_HEAD' ? { baseHead: head.baseHead.trim() } : {}),
    ...(outcomes.length > 0 ? { refundTerms } : {}),
  };
}

/** A head the auction holds, as its editor starts: an outcome it does not answer takes the preset. */
function headDraftOf(head: PaymentHead, key: string): HeadDraft {
  const type = nameOf(head.type);
  const held = head.refundTerms ?? {};
  const answerOf = (outcome: RefundOutcome): RefundabilityName => {
    const answer = held[outcome];
    return answer ? nameOf(answer) : PRESET_TERMS[type][outcome];
  };
  return {
    key,
    name: head.name,
    description: head.description,
    type,
    basis: nameOf(head.basis),
    value: String(head.value),
    baseHead: head.baseHead ?? '',
    refundTerms: {
      noAward: answerOf('noAward'),
      settlement: answerOf('settlement'),
      unfulfilment: answerOf('unfulfilment'),
    },
  };
}

const TYPE_ORDER: PaymentHeadTypeName[] = ['DEPOSIT', 'PRICE', 'FEE', 'TAX'];

const byTypeThenName = (one: PaymentHead, other: PaymentHead): number =>
  TYPE_ORDER.indexOf(nameOf(one.type)) - TYPE_ORDER.indexOf(nameOf(other.type)) ||
  one.name.localeCompare(other.name);

/**
 * The heads in an order of the screen's own: deposits, shares of the price, fees, and each tax
 * after the head it is taken of. The backend reads them back in another order than they were
 * sent (BF-20-23), so the order they come in says nothing.
 */
function headsInOrder(heads: readonly PaymentHead[]): PaymentHead[] {
  const isTax = (head: PaymentHead) => nameOf(head.type) === 'TAX';
  const own = heads.filter((head) => !isTax(head)).sort(byTypeThenName);
  const taxes = heads.filter(isTax).sort(byTypeThenName);
  const placed = own.flatMap((head) => [
    head,
    ...taxes.filter((tax) => tax.baseHead === head.name),
  ]);
  const unplaced = taxes.filter((tax) => !placed.includes(tax));
  return [...placed, ...unplaced];
}

/** The heads a saved payment holds, as its editor starts. */
export function headDraftsOf(heads: readonly PaymentHead[]): HeadDraft[] {
  return headsInOrder(heads).map((head, index) => headDraftOf(head, `held-${index}`));
}

/**
 * The heads with one of them changed. A head is named by the taxes taken of it, so a new name is
 * carried to them.
 */
export function headsWithChange(
  heads: readonly HeadDraft[],
  key: string,
  change: Partial<HeadDraft>,
): HeadDraft[] {
  const before = heads.find((head) => head.key === key);
  const oldName = before?.name.trim() ?? '';
  // While two heads have one name (a name being typed passes through another's), the taxes
  // named by it are the other head's: they stay where they are.
  const isNamedAlone = !heads.some((head) => head.key !== key && head.name.trim() === oldName);
  const isRenamed = change.name !== undefined && oldName !== '' && isNamedAlone;
  return heads.map((head) => {
    if (head.key === key) return { ...head, ...change };
    const followsIt = isRenamed && head.baseHead.trim() === oldName;
    return followsIt ? { ...head, baseHead: change.name ?? '' } : head;
  });
}

/** The heads without one of them; a tax taken of it is left to choose another. */
export function headsWithout(heads: readonly HeadDraft[], key: string): HeadDraft[] {
  const removed = heads.find((head) => head.key === key);
  const name = removed?.name.trim() ?? '';
  return heads
    .filter((head) => head.key !== key)
    .map((head) =>
      name !== '' && head.baseHead.trim() === name ? { ...head, baseHead: '' } : head,
    );
}
