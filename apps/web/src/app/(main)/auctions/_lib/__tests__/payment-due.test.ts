import type { OwnPaymentDue, OwnStepProgress, Step } from '@oxneer/api';

import {
  CREDITED_DUE,
  CREDITED_STEP,
  OFFLINE_DUE,
  OFFLINE_STEP,
  ONLINE_DUE,
  ONLINE_STEP,
  WINNER_DUE,
  WINNER_STEP,
} from '../../_testing/payment-fixture';
import { TERMS } from '../../_testing/auction-fixture';
import { auctionWithForm } from '../../_testing/form-fixture';
import {
  amountAsDefined,
  headsAsDefined,
  headsOf,
  moneyOfText,
  paymentMadeOf,
  paymentToRead,
  sumInWords,
  termsAsDefined,
  type PaymentHead,
} from '../payment-due';

const BEFORE = { isBeforeAuction: true, currency: 'INR', direction: 'FORWARD' } as const;
const AFTER = { ...BEFORE, isBeforeAuction: false } as const;

const headNamed = (step: Step, name: string) =>
  headsOf(step).find((head) => head.name === name) as PaymentHead;
const EMD = headNamed(ONLINE_STEP, 'EMD');
const SECURITY = headNamed(ONLINE_STEP, 'Bid security');
const FEE = headNamed(ONLINE_STEP, 'Participation fee');
const GST = headNamed(ONLINE_STEP, 'GST');
const PRICE = headNamed(WINNER_STEP, 'Winning amount');

describe('the heads of a step', () => {
  test('a payment step has its heads; a tax follows the head it is taken of, wherever the backend put it', () => {
    // The backend answered EMD, Bid security, GST, Participation fee.
    expect(headsOf(ONLINE_STEP).map((head) => head.name)).toEqual([
      'EMD',
      'Bid security',
      'Participation fee',
      'GST',
    ]);
  });

  test('two taxes of one head follow it in the order they came, and the others keep theirs', () => {
    const cess = { ...GST, name: 'Cess', value: 1 };
    const step = { ...ONLINE_STEP, heads: [cess, GST, EMD, FEE, SECURITY] } as Step;

    expect(headsOf(step).map((head) => head.name)).toEqual([
      'EMD',
      'Participation fee',
      'Cess',
      'GST',
      'Bid security',
    ]);
  });

  test('a tax of a tax follows its tax: no head is lost, however deep it is taken', () => {
    const cess = { ...GST, name: 'Cess', baseHead: 'GST' };
    const surcharge = { ...GST, name: 'Surcharge', baseHead: 'Cess' };
    const step = { ...ONLINE_STEP, heads: [surcharge, cess, GST, EMD, FEE] } as Step;

    expect(headsOf(step).map((head) => head.name)).toEqual([
      'EMD',
      'Participation fee',
      'GST',
      'Cess',
      'Surcharge',
    ]);
  });

  test('heads taken of each other in a circle are shown once each, and reading them ends', () => {
    const one = { ...GST, name: 'One', baseHead: 'Other' };
    const other = { ...GST, name: 'Other', baseHead: 'One' };
    const step = { ...ONLINE_STEP, heads: [one, EMD, other] } as Step;

    expect(headsOf(step).map((head) => head.name)).toEqual(['EMD', 'One', 'Other']);
  });

  test('a head taken of one the step does not have is still shown', () => {
    const step = { ...ONLINE_STEP, heads: [{ ...GST, baseHead: 'Gone' }, EMD] } as Step;

    expect(headsOf(step).map((head) => head.name)).toEqual(['GST', 'EMD']);
  });

  test('a step of another kind has none', () => {
    const terms = auctionWithForm().workflow!.find((step) => step.id === TERMS)!;

    expect(headsOf(terms)).toEqual([]);
  });

  test('a payment step that names no heads has none', () => {
    expect(headsOf({ ...ONLINE_STEP, heads: null } as unknown as Step)).toEqual([]);
  });
});

describe('an amount the backend wrote as a text', () => {
  test.each([
    ['₹500.00', '₹500.00'],
    ['₹50000.00', '₹50,000.00'],
    ['₹10200.00', '₹10,200.00'],
    ['₹1,25,000.50', '₹1,25,000.50'],
    ['818', '₹818.00'],
    [' ₹18.00 ', '₹18.00'],
    ['-₹250.00', '-₹250.00'],
  ])('%s is written the way this app writes money', (text, money) => {
    expect(moneyOfText(text, 'INR')).toBe(money);
  });

  test.each(['2% of Winning Price', 'To be decided', '₹500.00 per unit', '₹', '12.5.1', ''])(
    'a text that is no plain amount stays as it came: %s',
    (text) => {
      expect(moneyOfText(text, 'INR')).toBe(text);
    },
  );
});

describe('how an amount is worked out, while none is known', () => {
  test('a fixed amount is the amount, in the auction’s currency', () => {
    expect(amountAsDefined(EMD, BEFORE)).toBe('₹500.00');
    expect(amountAsDefined(EMD, { ...BEFORE, currency: 'USD' })).toBe('$500.00');
  });

  test('a share of the price: of the opening price before the auction, of the winning price after it', () => {
    expect(amountAsDefined(SECURITY, BEFORE)).toBe('2% of the opening price');
    expect(amountAsDefined(PRICE, AFTER)).toBe('100% of the winning price');
  });

  test('a share of another head names it', () => {
    expect(amountAsDefined(GST, BEFORE)).toBe('18% of Participation fee');
    expect(amountAsDefined({ ...GST, baseHead: null }, BEFORE)).toBe('18% of another part');
  });
});

describe('what happens to a head’s money, in the backend’s sentences', () => {
  // The recorded answers hold the backend's own text for each head: the two must read alike,
  // but for the apostrophe this app sets.
  const asTheBackendWrote = (due: OwnPaymentDue, name: string) =>
    ((due.evaluation!.details as Record<string, { terms: string }>)[name]!.terms ?? '').replaceAll(
      "'",
      '’',
    );

  test.each([
    ['a deposit counted towards the price', EMD, 'EMD'],
    ['a deposit returned either way', SECURITY, 'Bid security'],
    ['a fee no outcome returns', FEE, 'Participation fee'],
    ['a tax, which goes with its head', GST, 'GST'],
  ])('%s', (_what, head, name) => {
    expect(termsAsDefined(head, 'FORWARD')).toBe(asTheBackendWrote(ONLINE_DUE, name));
  });

  test('the winner’s share of the price answers only for a sale that is not completed', () => {
    expect(termsAsDefined(PRICE, 'FORWARD')).toBe(asTheBackendWrote(WINNER_DUE, 'Winning amount'));
    expect(termsAsDefined(PRICE, 'FORWARD')).toBe(
      'Returned if you win but don’t complete the purchase.',
    );
  });

  test('in a reverse auction the sale is a supply', () => {
    expect(termsAsDefined(SECURITY, 'REVERSE')).toBe(
      'Returned if you don’t win or the auction doesn’t go ahead. Returned after you complete the supply. Kept (forfeited) if you win but don’t complete the supply.',
    );
  });

  const withTerms = (
    noAward: string | null,
    settlement: string | null,
    unfulfilment: string | null,
  ) =>
    ({
      ...EMD,
      refundTerms: Object.fromEntries(
        Object.entries({ noAward, settlement, unfulfilment }).map(([outcome, answer]) => [
          outcome,
          answer ? { [answer]: answer } : null,
        ]),
      ),
    }) as PaymentHead;

  test('a deposit kept from who does not win, and after the sale', () => {
    expect(
      termsAsDefined(withTerms('NON_REFUNDABLE', 'NON_REFUNDABLE', 'REFUNDABLE'), 'FORWARD'),
    ).toBe(
      'Not returned if you don’t win. Not returned when you complete the purchase. Returned if you win but don’t complete the purchase.',
    );
  });

  test('"counted towards the price" at another outcome than the sale reads as kept', () => {
    expect(termsAsDefined(withTerms('CREDITED', 'REFUNDABLE', 'CREDITED'), 'FORWARD')).toBe(
      'Not returned if you don’t win. Returned after you complete the purchase. Kept (forfeited) if you win but don’t complete the purchase.',
    );
  });

  test('a head with one answer, which keeps the money, is a fee too', () => {
    expect(termsAsDefined(withTerms(null, null, 'NON_REFUNDABLE'), 'FORWARD')).toBe(
      'A fee: never returned.',
    );
  });

  test('a head with terms that answer nothing says nothing', () => {
    expect(termsAsDefined(withTerms(null, null, null), 'FORWARD')).toBe('');
  });

  test('a tax that names no head still says it goes with one', () => {
    expect(termsAsDefined({ ...GST, baseHead: null }, 'FORWARD')).toBe(
      'Returned or kept with the part it is taken of.',
    );
  });
});

describe('the heads as the step defines them, for someone the step is not open for', () => {
  test('each with its kind, what it is for, how its amount is worked out and its terms', () => {
    expect(headsAsDefined(ONLINE_STEP, BEFORE)).toEqual([
      {
        name: 'EMD',
        kind: 'Deposit',
        description: 'Returned to who does not win',
        amount: '₹500.00',
        terms:
          'Returned if you don’t win or the auction doesn’t go ahead. Counted towards the price if you win. Kept (forfeited) if you win but don’t complete the purchase.',
      },
      expect.objectContaining({ name: 'Bid security', amount: '2% of the opening price' }),
      expect.objectContaining({
        name: 'Participation fee',
        kind: 'Fee',
        terms: 'A fee: never returned.',
      }),
      expect.objectContaining({ name: 'GST', kind: 'Tax', amount: '18% of Participation fee' }),
    ]);
  });

  test('the winner’s payment, before anybody has won', () => {
    expect(headsAsDefined(WINNER_STEP, AFTER)).toEqual([
      {
        name: 'Winning amount',
        kind: 'Price',
        description: 'The price',
        amount: '100% of the winning price',
        terms: 'Returned if you win but don’t complete the purchase.',
      },
    ]);
  });
});

describe('what the backend says is due', () => {
  test('each head in money, with the backend’s terms, and the sum', () => {
    const payment = paymentToRead(ONLINE_STEP, ONLINE_DUE, BEFORE);

    expect(payment.heads.map((head) => [head.name, head.amount])).toEqual([
      ['EMD', '₹500.00'],
      ['Bid security', '₹200.00'],
      ['Participation fee', '₹100.00'],
      ['GST', '₹18.00'],
    ]);
    expect(payment.heads[0]).toEqual({
      name: 'EMD',
      kind: 'Deposit',
      description: 'Returned to who does not win',
      amount: '₹500.00',
      terms:
        "Returned if you don't win or the auction doesn't go ahead. Counted towards the price if you win. Kept (forfeited) if you win but don't complete the purchase.",
    });
    expect(payment.total).toBe('₹818.00');
    expect(payment.credited).toBeNull();
    expect(payment.payOffline).toBe(false);
    expect(payment.payableLate).toBe(false);
  });

  test('a payment made outside the platform says so', () => {
    const payment = paymentToRead(OFFLINE_STEP, OFFLINE_DUE, BEFORE);

    expect(payment.payOffline).toBe(true);
    expect(payment.total).toBe('₹250.00');
  });

  test('the winner’s amount is written with its thousands, like the sum', () => {
    const payment = paymentToRead(WINNER_STEP, WINNER_DUE, AFTER);

    expect(payment.heads[0]!.amount).toBe('₹10,200.00');
    expect(payment.total).toBe('₹10,200.00');
  });

  const dueWith = (part: Partial<OwnPaymentDue>, details: Record<string, unknown> = {}) =>
    ({
      ...WINNER_DUE,
      ...part,
      evaluation: {
        ...WINNER_DUE.evaluation,
        details: { ...WINNER_DUE.evaluation!.details, ...details },
      },
    }) as OwnPaymentDue;

  test('the winner’s deposit counted towards the price, as the backend answered it', () => {
    const payment = paymentToRead(CREDITED_STEP, CREDITED_DUE, AFTER);

    expect(payment.heads.map((head) => [head.name, head.amount])).toEqual([
      ['Price', '₹10,100.00'],
    ]);
    expect(payment.credited).toBe('₹500.00');
    expect(payment.total).toBe('₹9,600.00');
  });

  test('deposits counted towards the price are said, and the sum is what is left to pay', () => {
    const payment = paymentToRead(
      WINNER_STEP,
      dueWith({ amount: 9700 }, { credited: '₹500.00', payable: '₹9700.00' }),
      AFTER,
    );

    expect(payment.credited).toBe('₹500.00');
    expect(payment.total).toBe('₹9,700.00');
    expect(payment.heads[0]!.amount).toBe('₹10,200.00');
  });

  test('a payment that can still be made after its time says so', () => {
    expect(paymentToRead(WINNER_STEP, dueWith({ payableLate: true }), AFTER).payableLate).toBe(
      true,
    );
  });

  test('a head the answer says nothing of keeps what the step defines', () => {
    const payment = paymentToRead(WINNER_STEP, dueWith({}, { 'Winning amount': undefined }), AFTER);

    expect(payment.heads[0]).toMatchObject({
      amount: '100% of the winning price',
      terms: 'Returned if you win but don’t complete the purchase.',
    });
  });

  test('a head the answer says nothing of is written in the answer’s currency too', () => {
    const inDollars = { ...dueWith({ currency: 'USD' }), evaluation: { details: {} } };
    const fixed = { ...WINNER_STEP, heads: [EMD] } as Step;

    const payment = paymentToRead(fixed, inDollars as OwnPaymentDue, AFTER);

    expect(payment.heads[0]!.amount).toBe('$500.00');
  });

  test('an amount that is no plain amount yet is shown as the backend wrote it', () => {
    const payment = paymentToRead(
      WINNER_STEP,
      dueWith({}, { 'Winning amount': { amount: '2% of Winning Price', terms: ' ' } }),
      AFTER,
    );

    expect(payment.heads[0]!.amount).toBe('2% of Winning Price');
    // An empty text is no terms: the step's own stand in.
    expect(payment.heads[0]!.terms).toBe('Returned if you win but don’t complete the purchase.');
  });

  test('an answer without an evaluation, a sum or a currency still reads: the step’s heads, nothing to pay', () => {
    const bare = { payOffline: null, payableLate: null } as OwnPaymentDue;

    const payment = paymentToRead(ONLINE_STEP, bare, { ...BEFORE, currency: 'USD' });

    expect(payment.heads.map((head) => head.amount)).toEqual([
      '$500.00',
      '2% of the opening price',
      '$100.00',
      '18% of Participation fee',
    ]);
    expect(payment.total).toBe('$0.00');
    expect(payment.credited).toBeNull();
    expect(payment.payOffline).toBe(false);
    expect(payment.payableLate).toBe(false);
  });

  test('the answer’s currency is the one the amounts are written in', () => {
    const payment = paymentToRead(ONLINE_STEP, { ...ONLINE_DUE, currency: 'USD' }, BEFORE);

    expect(payment.total).toBe('$818.00');
    expect(payment.heads[0]!.amount).toBe('$500.00');
  });
});

describe('what the sum is called', () => {
  test.each([
    ['PENDING', 'To pay'],
    ['REJECTED', 'To pay'],
    ['SUBMITTED', 'Reported as paid'],
    ['COMPLETED', 'Paid'],
    ['SKIPPED', 'Amount'],
  ] as const)('for a step that is %s: %s', (state, words) => {
    expect(sumInWords(state)).toBe(words);
  });

  test('for someone the step is not open for it is what is to pay', () => {
    expect(sumInWords(null)).toBe('To pay');
  });
});

describe('what the record keeps of a payment made', () => {
  const progressWith = (evidence: unknown) => ({ evidence }) as OwnStepProgress;

  test('a payment outside the platform: its reference and when it was paid', () => {
    const progress = progressWith({
      type: 'OFFLINE_PAYMENT',
      reference: 'Cheque 004512',
      paidAt: '2026-12-26T15:29:38+05:30',
    });

    expect(paymentMadeOf(progress, 'INR')).toEqual({
      how: 'OUTSIDE',
      reference: 'Cheque 004512',
      paidAt: '2026-12-26T15:29:38+05:30',
    });
  });

  test('a payment online: the amount, in money, and when', () => {
    const progress = progressWith({
      type: 'ONLINE_PAYMENT',
      amount: 18000,
      paidAt: '2026-12-26T15:29:38+05:30',
      paymentId: 'pay1',
    });

    expect(paymentMadeOf(progress, 'INR')).toEqual({
      how: 'ONLINE',
      amount: '₹18,000.00',
      paidAt: '2026-12-26T15:29:38+05:30',
    });
  });

  test('a payment the deposits paid: what they paid', () => {
    expect(paymentMadeOf(progressWith({ type: 'PRICE_CREDITED', amount: 500 }), 'USD')).toEqual({
      how: 'CREDITED',
      amount: '$500.00',
    });
  });

  test.each([
    ['no record of the step', null],
    ['a step nothing was done on', progressWith(null)],
    ['what another kind of step left behind', progressWith({ type: 'TERMS_ACCEPTED' })],
  ])('%s: nothing', (_what, progress) => {
    expect(paymentMadeOf(progress, 'INR')).toBeNull();
  });
});
