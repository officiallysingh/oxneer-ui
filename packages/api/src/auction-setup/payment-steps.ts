/**
 * A payment step of the setup (setup.md, "Payment heads"; payments.md, "Payment steps"): how it
 * is paid, and the heads it asks for. The amount due is the sum of the heads. The step itself is
 * added, changed and deleted with the calls of `workflow.ts`.
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { dataOf } from '../versioned';
import { labelOf, nameOf, type Labelled } from '../wire';
import type { Choice } from './model';

/** One part of a payment, as a request sends it. */
export type PaymentHeadInput = Schemas['PaymentHeadInput'];
/** One part of a payment, as it is read: its type, basis and refund terms carry their labels. */
export type PaymentHead = Schemas['PaymentHead'];

/** What the part is: a security, a share of the winning price, a charge, or a tax on another head. */
export type PaymentHeadTypeName = PaymentHeadInput['type'];
/** How its value is read: an amount, a percentage of the price, or a percentage of another head. */
export type PaymentHeadBasisName = PaymentHeadInput['basis'];

export type RefundTermsInput = Schemas['RefundTermsInput'];
/** The outcomes a head answers: nobody wins, the winner settles, the winner defaults. */
export type RefundOutcome = keyof RefundTermsInput;
/** What happens to the amount at an outcome. */
export type RefundabilityName = NonNullable<RefundTermsInput[RefundOutcome]>;

/** How a payment is made: through the platform, or outside it and reported. */
export type PaymentModeName = 'ONLINE' | 'OFFLINE';

/** The modes a payment step can take, each with the platform's label. Any signed-in user reads them. */
export async function listPaymentModes(api: Api): Promise<Choice[]> {
  const answer = await api.GET('/api/v1/payments/modes');
  const pairs = dataOf(answer) as Labelled<string>[];
  return pairs.map((pair) => ({ name: nameOf(pair), label: labelOf(pair) }));
}
