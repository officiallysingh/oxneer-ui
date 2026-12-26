/** The payment step, to read. The due call is mocked; the journeys read the backend. */
import type { ReactNode } from 'react';
import {
  getOwnPaymentDue,
  type Auction,
  type OwnParticipant,
  type OwnPaymentDue,
} from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { checklistOf, entryOf } from '../../../_lib/step-checklist';
import { NOW, recordWith, TERMS } from '../../../_testing/auction-fixture';
import {
  auctionWithPayments,
  OFFLINE,
  OFFLINE_DUE,
  ONLINE,
  ONLINE_DUE,
  WINNING,
  withEvidence,
} from '../../../_testing/payment-fixture';
import { PaymentStep } from '../PaymentStep';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getOwnPaymentDue: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));
jest.mock('../../../_hooks/useReader', () => ({
  useReader: () => ({ reader: 'bela', isKnown: true }),
}));

const readDue = jest.mocked(getOwnPaymentDue);

const steps = (online: 'PENDING' | 'COMPLETED' | 'SUBMITTED' | 'SKIPPED' = 'PENDING') =>
  recordWith('NA', { [TERMS]: 'COMPLETED', [ONLINE]: online, [OFFLINE]: 'PENDING' });
const TERMS_TO_DO = recordWith('NA', { [TERMS]: 'PENDING', [ONLINE]: 'PENDING' });
const PAID_AT = '2026-12-19T09:59:38.000Z';

interface Shown {
  record?: OwnParticipant | null;
  stepId?: string;
  auction?: Auction;
}

function show({ record = steps(), stepId = ONLINE, auction = auctionWithPayments() }: Shown = {}) {
  const entry = entryOf(checklistOf(auction, record, NOW), stepId)!;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<PaymentStep auction={auction} entry={entry} />, { wrapper });
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);
const slots = (name: string) => [...document.querySelectorAll(`[data-slot="${name}"]`)];
const read = () => waitFor(() => expect(slot('payment-step')).toBeInTheDocument());
const dueWith = (part: Partial<OwnPaymentDue>, details: Record<string, unknown> = {}) =>
  ({
    ...ONLINE_DUE,
    ...part,
    evaluation: {
      ...ONLINE_DUE.evaluation,
      details: { ...ONLINE_DUE.evaluation!.details, ...details },
    },
  }) as OwnPaymentDue;

beforeEach(() => {
  readDue.mockReset().mockResolvedValue(ONLINE_DUE);
});

describe('what is due, for someone the step is open for', () => {
  test('while it is read, the shape of what comes stands in its place', () => {
    readDue.mockReturnValue(new Promise(() => {}));

    show();

    expect(slot('payment-skeleton')).toBeInTheDocument();
    expect(slot('payment-step')).not.toBeInTheDocument();
  });

  test('each head with its kind, what it is for, its amount and what happens to the money', async () => {
    show();
    await read();

    const heads = within(screen.getByRole('list', { name: 'What this payment is made of' }));
    const [emd, security, fee, tax] = heads.getAllByRole('listitem');
    expect(emd).toHaveTextContent('EMD');
    expect(emd).toHaveTextContent('Deposit');
    expect(emd).toHaveTextContent('Returned to who does not win');
    expect(within(emd!).getByText('₹500.00')).toHaveAttribute('data-slot', 'payment-head-amount');
    expect(emd!.querySelector('[data-slot="payment-head-terms"]')).toHaveTextContent(
      "Returned if you don't win or the auction doesn't go ahead. Counted towards the price if you win. Kept (forfeited) if you win but don't complete the purchase.",
    );
    expect(security).toHaveTextContent('₹200.00');
    // The tax stands after the fee it is taken of.
    expect(fee).toHaveTextContent('Participation fee');
    expect(fee).toHaveTextContent('A fee: never returned.');
    expect(tax).toHaveTextContent('GST');
    expect(tax).toHaveTextContent('₹18.00');
    expect(tax).toHaveTextContent('Returned or kept with Participation fee.');
  });

  test('the sum to pay, and that it is paid online', async () => {
    show();
    await read();

    expect(slot('payment-sum')).toHaveTextContent('To pay');
    expect(slot('payment-total')).toHaveTextContent('₹818.00');
    expect(slot('payment-credited')).not.toBeInTheDocument();
    expect(slot('payment-mode')).toHaveTextContent('It is paid online, on this platform.');
    expect(slot('payment-late')).not.toBeInTheDocument();
  });

  test('paying is not on this page yet, and the page says what the person can do', async () => {
    show();
    await read();

    expect(slot('payment-not-here')).toHaveTextContent(
      'Paying on this page is not available yet. Ask the auctioneer how to pay meanwhile',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('a payment outside the platform says how it is paid, and that reporting it is not here yet', async () => {
    readDue.mockResolvedValue(OFFLINE_DUE);

    show({ stepId: OFFLINE, record: steps('COMPLETED') });
    await read();

    expect(slot('payment-total')).toHaveTextContent('₹250.00');
    expect(slot('payment-mode')).toHaveTextContent(
      'It is paid outside the platform (cash, cheque or bank transfer) and reported to the auctioneer, who confirms it.',
    );
    expect(slot('payment-mode')).not.toHaveTextContent('more than can be paid online');
    expect(slot('payment-not-here')).toHaveTextContent(
      'Reporting a payment on this page is not available yet.',
    );
  });

  test('an online payment too large to pay online says so, and is paid outside the platform', async () => {
    readDue.mockResolvedValue(dueWith({ payOffline: true }));

    show();
    await read();

    expect(slot('payment-mode')).toHaveTextContent(
      'This amount is more than can be paid online. It is paid outside the platform',
    );
    expect(slot('payment-not-here')).toHaveTextContent('Reporting a payment');
  });

  test('a payment that waits for an earlier step is read, and nothing is said of paying', async () => {
    show({ record: TERMS_TO_DO });
    await read();

    expect(slot('payment-total')).toHaveTextContent('₹818.00');
    expect(slot('payment-not-here')).not.toBeInTheDocument();
  });

  test('the deposits counted towards the price are taken off, and the sum is what is left', async () => {
    readDue.mockResolvedValue(
      dueWith({ amount: 318 }, { credited: '₹500.00', payable: '₹318.00' }),
    );

    show();
    await read();

    expect(slot('payment-credited')).toHaveTextContent(
      'Your deposits counted towards the price−₹500.00',
    );
    expect(slot('payment-total')).toHaveTextContent('₹318.00');
  });

  test('a payment whose time is over and that can still be made says so', async () => {
    readDue.mockResolvedValue(dueWith({ payableLate: true }));

    show();
    await read();

    expect(slot('payment-late')).toHaveTextContent(
      'The time for this payment is over. It can still be made while the auctioneer decides',
    );
  });

  test('a refusal is said, and the answer can be read again', async () => {
    readDue.mockRejectedValueOnce(new Error('no answer'));

    show();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('What is due could not be read.');
    expect(slot('payment-step')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    await read();
    expect(readDue).toHaveBeenCalledTimes(2);
  });
});

describe('a payment that is made', () => {
  test('entered by the auctioneer: the sum is what was paid, with the reference and the day to check', async () => {
    const paid = withEvidence(steps('COMPLETED'), ONLINE, {
      type: 'OFFLINE_PAYMENT',
      reference: 'Cheque 004512',
      paidAt: PAID_AT,
    });

    show({ record: paid });
    await read();

    expect(slot('payment-sum')).toHaveTextContent('Paid');
    expect(slot('payment-sum')).not.toHaveTextContent('To pay');
    expect(slot('payment-made')).toHaveTextContent(
      /^Paid outside the platform on .+\. Reference: Cheque 004512$/,
    );
    expect(slot('payment-made')!.querySelector('time')).toHaveAttribute('datetime', PAID_AT);
    // How it would be paid and that paying is not here are no longer the point.
    expect(slot('payment-mode')).not.toBeInTheDocument();
    expect(slot('payment-not-here')).not.toBeInTheDocument();
  });

  test('the day it was paid is said in the auction’s time too, for a viewer elsewhere', async () => {
    const paid = withEvidence(steps('COMPLETED'), ONLINE, {
      type: 'OFFLINE_PAYMENT',
      reference: 'Cheque 004512',
      paidAt: PAID_AT,
    });
    const inTokyo = auctionWithPayments({ settings: { currency: 'INR', timeZone: 'Asia/Tokyo' } });

    show({ record: paid, auction: inTokyo });
    await read();

    expect(slot('payment-made')).toHaveTextContent('(auction time)');
  });

  test('paid online: the amount and when', async () => {
    const paid = withEvidence(steps('COMPLETED'), ONLINE, {
      type: 'ONLINE_PAYMENT',
      amount: 818,
      paidAt: PAID_AT,
      paymentId: 'pay1',
    });

    show({ record: paid });
    await read();

    expect(slot('payment-made')).toHaveTextContent(/^₹818\.00 paid online on .+\.$/);
    expect(slot('payment-made')!.querySelector('time')).toHaveAttribute('datetime', PAID_AT);
  });

  test('paid by the deposits counted towards the price', async () => {
    const paid = withEvidence(steps('COMPLETED'), ONLINE, { type: 'PRICE_CREDITED', amount: 500 });

    show({ record: paid });
    await read();

    expect(slot('payment-made')).toHaveTextContent(
      'Your deposits counted towards the price paid this: ₹500.00.',
    );
  });

  test('a payment outside the platform that could be corrected says that correcting is not here yet', async () => {
    readDue.mockResolvedValue(OFFLINE_DUE);
    const record = recordWith('NA', {
      [TERMS]: 'COMPLETED',
      [ONLINE]: 'COMPLETED',
      [OFFLINE]: 'COMPLETED',
    });
    const paid = withEvidence(record, OFFLINE, {
      type: 'OFFLINE_PAYMENT',
      reference: 'Receipt 0042',
      paidAt: PAID_AT,
    });

    show({ record: paid, stepId: OFFLINE });
    await read();

    expect(slot('payment-change-not-here')).toHaveTextContent(
      'Correcting a payment on this page is not available yet. Contact the auctioneer if something is wrong with it.',
    );
    expect(slot('payment-not-here')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('a payment made online stays as it is: nothing is said of correcting it', async () => {
    const paid = withEvidence(steps('COMPLETED'), ONLINE, {
      type: 'ONLINE_PAYMENT',
      amount: 818,
      paidAt: PAID_AT,
      paymentId: 'pay1',
    });

    show({ record: paid });
    await read();

    expect(slot('payment-change-not-here')).not.toBeInTheDocument();
  });

  test('reported and not yet confirmed: the sum is what was reported', async () => {
    const reported = withEvidence(steps('SUBMITTED'), ONLINE, {
      type: 'OFFLINE_PAYMENT',
      reference: 'UTR 42',
      paidAt: PAID_AT,
    });

    show({ record: reported });
    await read();

    expect(slot('payment-sum')).toHaveTextContent('Reported as paid');
    expect(slot('payment-made')).toHaveTextContent('Reference: UTR 42');
  });

  test('a completed step with nothing kept of how it was paid still says how it is paid', async () => {
    show({ record: steps('COMPLETED') });
    await read();

    expect(slot('payment-sum')).toHaveTextContent('Paid');
    expect(slot('payment-made')).not.toBeInTheDocument();
    expect(slot('payment-mode')).toBeInTheDocument();
  });
});

describe('someone the step is not open for', () => {
  test('a visitor reads what the payment is made of and how it is paid, and no sum', () => {
    show({ record: null });

    expect(readDue).not.toHaveBeenCalled();
    expect(slots('payment-head-amount').map((amount) => amount.textContent)).toEqual([
      '₹500.00',
      '2% of the opening price',
      '₹100.00',
      '18% of Participation fee',
    ]);
    expect(slot('payment-sum')).not.toBeInTheDocument();
    expect(slot('payment-mode')).toHaveTextContent('It is paid online, on this platform.');
    expect(slot('payment-not-here')).not.toBeInTheDocument();
  });

  test('the winner’s payment, before anybody has won', () => {
    show({ stepId: WINNING });

    expect(slot('payment-head')).toHaveTextContent('100% of the winning price');
    expect(slot('payment-head-terms')).toHaveTextContent(
      'Returned if you win but don’t complete the purchase.',
    );
    expect(slot('payment-mode')).toHaveTextContent('It is paid outside the platform');
    expect(slot('payment-mode')).not.toHaveTextContent('more than can be paid online');
  });

  test('a payment that names no heads shows no empty list', () => {
    const auction = auctionWithPayments();
    const bare = auction.workflow!.map((step) =>
      step.id === ONLINE ? { ...step, heads: [] } : step,
    );

    show({ record: null, auction: { ...auction, workflow: bare } as Auction });

    expect(slot('payment-heads')).not.toBeInTheDocument();
    expect(slot('payment-mode')).toBeInTheDocument();
  });

  test('a head without a description or terms shows neither line', () => {
    const auction = auctionWithPayments();
    const bare = auction.workflow!.map((step) =>
      step.id === WINNING
        ? {
            ...step,
            heads: [
              { ...(step as { heads: object[] }).heads[0], description: '', refundTerms: {} },
            ],
          }
        : step,
    );

    show({ stepId: WINNING, auction: { ...auction, workflow: bare } as Auction });

    expect(slot('payment-head')!.querySelectorAll('p')).toHaveLength(2);
    expect(slot('payment-head-terms')).not.toBeInTheDocument();
  });
});
