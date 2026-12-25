/** A payment asked before the auction, with its heads: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { nameOf } from '../../wire';
import { setPreAuctionRules } from '../participation';
import { listPaymentModes, type PaymentHead, type PaymentHeadInput } from '../payment-steps';
import { addStep, type WorkflowStepInput } from '../workflow';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

const EMD: PaymentHeadInput = {
  name: 'EMD',
  description: 'Earnest money deposit',
  type: 'DEPOSIT',
  basis: 'FIXED_AMOUNT',
  value: 50000,
  refundTerms: { noAward: 'REFUNDABLE', settlement: 'CREDITED', unfulfilment: 'NON_REFUNDABLE' },
};

const paymentOf = (heads: PaymentHeadInput[]): WorkflowStepInput => ({
  type: 'PRE_AUCTION_PAYMENT_STEP',
  name: 'Earnest money deposit',
  mandatory: true,
  mode: 'ONLINE',
  deadline: 'PT24H',
  heads,
});

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('how a payment is made', () => {
  test('is chosen from the modes the platform lists, each with its label', async () => {
    const { api, backend } = setupClientAnswering('payment-modes-200.json');

    const modes = await listPaymentModes(api);

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe('/api/v1/payments/modes');
    expect(modes).toEqual([
      { name: 'ONLINE', label: 'Online' },
      { name: 'OFFLINE', label: 'Offline' },
    ]);
  });
});

describe('a payment step', () => {
  test('reads back with its mode and its heads: type, basis and what happens at each outcome', async () => {
    const { api } = setupClientAnswering('auction-with-payment-steps-200.json');

    const { data: auction } = await getAuction(api, ID);
    const steps = (auction.workflow ?? []) as {
      name?: string;
      mode?: Parameters<typeof nameOf>[0];
      deadline?: string;
      heads?: PaymentHead[];
    }[];
    const withTax = steps.find((step) => (step.heads ?? []).some((head) => head.name === 'GST'));
    const heads = withTax?.heads ?? [];
    const tax = heads.find((head) => head.name === 'GST');
    const fee = heads.find((head) => head.name === 'Participation fee');

    expect(withTax?.mode && nameOf(withTax.mode)).toBe('ONLINE');
    expect(withTax?.deadline).toBe('PT24H');
    // A tax is taken of another head, named, and has no refund terms of its own.
    expect(tax && nameOf(tax.type)).toBe('TAX');
    expect(tax && nameOf(tax.basis)).toBe('PERCENTAGE_OF_HEAD');
    expect(tax?.baseHead).toBe('Participation fee');
    expect(tax?.refundTerms ?? null).toBeNull();
    expect(fee && nameOf(fee.basis)).toBe('FIXED_AMOUNT');
    expect(fee?.value).toBe(1000);
    expect(fee?.refundTerms).toEqual({
      noAward: { NON_REFUNDABLE: 'Non-refundable' },
      settlement: { NON_REFUNDABLE: 'Non-refundable' },
      unfulfilment: { NON_REFUNDABLE: 'Non-refundable' },
    });
  });

  test('a head that breaks a rule is named by the rule, not by its place among the heads', async () => {
    const { api } = setupClientAnswering('workflow-post-400-payment-head-rules.json');

    const refusal = await refusalOf(addStep(api, ID, paymentOf([EMD])));

    expect(refusal.status).toBe(400);
    expect(refusal.violations.map((violation) => violation.field)).toEqual(['heads[].basisOfType']);
    expect(refusal.violations[0]?.message).toMatch(/TAX a PERCENTAGE_OF_HEAD/);
  });

  test('the rules of the heads together are named on the step', async () => {
    const { api } = setupClientAnswering('workflow-post-400-payment-step-rules.json');

    const refusal = await refusalOf(addStep(api, ID, paymentOf([EMD])));

    expect(refusal.violations.map((violation) => violation.field).sort()).toEqual([
      'noAwardAnswered',
      'withoutPriceHeads',
    ]);
  });

  test('an amount with more decimals than the currency has is refused by its code', async () => {
    const { api } = setupClientAnswering('workflow-post-409-payment-amount-too-precise.json');

    const refusal = await refusalOf(addStep(api, ID, paymentOf([{ ...EMD, value: 10.005 }])));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('payment-head-amount-too-precise');
    expect(refusal.detail).toMatch(/more decimals than the currency allows/);
  });

  test('with the first save, the same rules are named under the step’s place', async () => {
    const { api } = setupClientAnswering('pre-auction-rules-post-400-payment-heads.json');

    const refusal = await refusalOf(setPreAuctionRules(api, ID, { steps: [paymentOf([EMD])] }));

    expect(refusal.violations.map((violation) => violation.field).sort()).toEqual([
      'steps[0].heads[].basisOfType',
      'steps[0].noAwardAnswered',
    ]);
  });
});
