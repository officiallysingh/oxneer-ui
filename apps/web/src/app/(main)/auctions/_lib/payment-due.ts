/**
 * What a payment step asks for: its heads, each with its amount and what happens to the money at
 * each outcome, and the sum to pay now. Someone the step is open for reads it from the backend's
 * payment-due call; anyone else reads the heads as the step defines them.
 */
import {
  labelOf,
  nameOf,
  type AuctionDirection,
  type OwnPaymentDue,
  type OwnStepProgress,
  type OwnStepState,
  type Step,
} from '@oxneer/api';

import { formatMoney } from '@/lib/format/money';

/** One head of a payment step, as the backend names it. */
export type PaymentHead = NonNullable<Extract<Step, { heads?: unknown }>['heads']>[number];

/** One head, as a person reads it. */
export interface HeadToRead {
  name: string;
  /** "Deposit", "Fee", "Tax", "Price". */
  kind: string;
  description: string;
  /** The amount in money, or how it is worked out while no amount is known ("2% of the opening price"). */
  amount: string;
  /** What happens to the money at each outcome, in sentences. */
  terms: string;
}

/** What a payment step asks the person to pay now. */
export interface PaymentToRead {
  heads: HeadToRead[];
  /** The deposits counted towards the price at the award, in money; null when none were. */
  credited: string | null;
  /** The sum to pay now, in money. */
  total: string;
  /** The payment is made outside the platform and reported, whatever the step's mode says. */
  payOffline: boolean;
  /** The step's time is over, and paying still works while the auctioneer decides. */
  payableLate: boolean;
}

/**
 * The heads of a step, in the order a person reads them; none for a step that is no payment.
 * The backend keeps the heads as a set, in no order of the auctioneer's (BF-40-10), so a head
 * taken of another (a tax) can come before it: here it follows the head it is taken of. No
 * head is ever left out: the backend's sum counts every one of them.
 */
export function headsOf(step: Step): PaymentHead[] {
  const heads = 'heads' in step ? (step.heads ?? []) : [];
  const names = new Set(heads.map((head) => head.name));
  const standsAlone = (head: PaymentHead) => !head.baseHead || !names.has(head.baseHead);

  const inOrder: PaymentHead[] = [];
  // A tax can be taken of a tax, through as many as there are: each follows the one before it.
  const addWithItsTaxes = (head: PaymentHead) => {
    if (inOrder.includes(head)) return;
    inOrder.push(head);
    heads.filter((taken) => taken.baseHead === head.name).forEach(addWithItsTaxes);
  };
  heads.filter(standsAlone).forEach(addWithItsTaxes);
  // What is left names itself in a circle, which the backend refuses: shown all the same.
  heads.forEach(addWithItsTaxes);
  return inOrder;
}

/** What stands in `evaluation.details` under a head's name. */
interface HeadDetail {
  amount?: unknown;
  terms?: unknown;
}

const textOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

/** An amount as the backend writes it for a person: a symbol, digits, and decimals after a dot. */
const AMOUNT_TEXT = /^[^\d-]*(-?\d[\d,]*(?:\.\d+)?)$/;

/**
 * The backend gives a head's amount as a text of its own making ("₹50000.00", BF-40-09), the sum
 * as a number. So that both read alike, a text that is plainly an amount is written again the
 * way this app writes money; any other is shown as it came.
 */
export function moneyOfText(text: string, currency: string): string {
  const amount = AMOUNT_TEXT.exec(text.trim())?.[1];
  if (amount === undefined) return text;
  return formatMoney(Number(amount.replaceAll(',', '')), currency);
}

interface Defined {
  /** Whether the step is done before the auction: a share of the price is then of the opening price. */
  isBeforeAuction: boolean;
  currency: string;
  direction: AuctionDirection;
}

/** How a head's amount is worked out, for someone no amount is worked out for yet. */
export function amountAsDefined(head: PaymentHead, { isBeforeAuction, currency }: Defined): string {
  switch (nameOf(head.basis)) {
    case 'FIXED_AMOUNT':
      return formatMoney(head.value, currency);
    case 'PERCENTAGE_OF_PRICE':
      return `${head.value}% of the ${isBeforeAuction ? 'opening' : 'winning'} price`;
    case 'PERCENTAGE_OF_HEAD':
      return `${head.value}% of ${head.baseHead ?? 'another part'}`;
  }
}

/**
 * What happens to a head's money, in the backend's own sentences (`PaymentHead.termsText`): the
 * payment-due call writes them for someone the step is open for, and anyone else reads the same
 * here. A tax goes with the head it is taken of; a head no outcome returns is a fee.
 */
export function termsAsDefined(head: PaymentHead, direction: AuctionDirection): string {
  const terms = head.refundTerms;
  if (!terms) return `Returned or kept with ${head.baseHead ?? 'the part it is taken of'}.`;

  const answers = [terms.noAward, terms.settlement, terms.unfulfilment].map((answer) =>
    answer ? nameOf(answer) : null,
  );
  const [noAward, settlement, unfulfilment] = answers;
  const given = answers.filter((answer) => answer !== null);
  if (given.length > 0 && given.every((answer) => answer === 'NON_REFUNDABLE')) {
    return 'A fee: never returned.';
  }

  const sale = direction === 'FORWARD' ? 'purchase' : 'supply';
  const sentences: string[] = [];
  if (noAward) {
    sentences.push(
      noAward === 'REFUNDABLE'
        ? 'Returned if you don’t win or the auction doesn’t go ahead.'
        : 'Not returned if you don’t win.',
    );
  }
  if (settlement === 'CREDITED') sentences.push('Counted towards the price if you win.');
  if (settlement === 'REFUNDABLE') sentences.push(`Returned after you complete the ${sale}.`);
  if (settlement === 'NON_REFUNDABLE') {
    sentences.push(`Not returned when you complete the ${sale}.`);
  }
  if (unfulfilment) {
    sentences.push(
      unfulfilment === 'REFUNDABLE'
        ? `Returned if you win but don’t complete the ${sale}.`
        : `Kept (forfeited) if you win but don’t complete the ${sale}.`,
    );
  }
  return sentences.join(' ');
}

/** The heads as the step defines them: for someone the step is not open for. */
export function headsAsDefined(step: Step, defined: Defined): HeadToRead[] {
  return headsOf(step).map((head) => ({
    name: head.name,
    kind: labelOf(head.type),
    description: head.description,
    amount: amountAsDefined(head, defined),
    terms: termsAsDefined(head, defined.direction),
  }));
}

/**
 * What the backend says is due, head by head in the step's order. A head the answer says
 * nothing of keeps what the step defines.
 */
export function paymentToRead(step: Step, due: OwnPaymentDue, defined: Defined): PaymentToRead {
  const currency = due.currency ?? defined.currency;
  const details = (due.evaluation?.details ?? {}) as Record<string, unknown>;
  const detailOf = (head: PaymentHead) => (details[head.name] ?? {}) as HeadDetail;
  const money = (value: unknown) => {
    const text = textOf(value);
    return text === null ? null : moneyOfText(text, currency);
  };

  return {
    heads: headsOf(step).map((head) => ({
      name: head.name,
      kind: labelOf(head.type),
      description: head.description,
      amount: money(detailOf(head).amount) ?? amountAsDefined(head, { ...defined, currency }),
      terms: textOf(detailOf(head).terms) ?? termsAsDefined(head, defined.direction),
    })),
    credited: money(details.credited),
    total: formatMoney(due.amount ?? 0, currency),
    payOffline: due.payOffline === true,
    payableLate: due.payableLate === true,
  };
}

/**
 * What the sum of a payment is called. The backend's answer keeps naming the step's amount after
 * it is paid, so the person's state with the step says what the sum is to them.
 */
export function sumInWords(state: OwnStepState | null): string {
  switch (state) {
    case 'COMPLETED':
      return 'Paid';
    case 'SUBMITTED':
      return 'Reported as paid';
    case 'SKIPPED':
      return 'Amount';
    default:
      return 'To pay';
  }
}

/** What the person's record keeps of a payment made or reported. */
export type PaymentMade =
  /** Outside the platform, as the person reported it or the auctioneer entered it. */
  | { how: 'OUTSIDE'; reference: string; paidAt: string }
  | { how: 'ONLINE'; amount: string; paidAt: string }
  /** Nothing was left to pay: the deposits counted towards the price paid it. */
  | { how: 'CREDITED'; amount: string };

export function paymentMadeOf(
  progress: OwnStepProgress | null,
  currency: string,
): PaymentMade | null {
  const evidence = progress?.evidence;
  switch (evidence?.type) {
    case 'OFFLINE_PAYMENT':
      return { how: 'OUTSIDE', reference: evidence.reference, paidAt: evidence.paidAt };
    case 'ONLINE_PAYMENT':
      return {
        how: 'ONLINE',
        amount: formatMoney(evidence.amount, currency),
        paidAt: evidence.paidAt,
      };
    case 'PRICE_CREDITED':
      return { how: 'CREDITED', amount: formatMoney(evidence.amount, currency) };
    default:
      return null;
  }
}
