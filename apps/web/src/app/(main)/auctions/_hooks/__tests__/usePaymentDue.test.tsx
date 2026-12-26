/** What is read for a payment step, and for whom. The call is mocked; the journeys read the backend. */
import type { ReactNode } from 'react';
import { getOwnPaymentDue, type Auction, type OwnParticipant } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { checklistOf, entryOf } from '../../_lib/step-checklist';
import { NOW, recordWith, TERMS } from '../../_testing/auction-fixture';
import {
  auctionWithPayments,
  OFFLINE,
  ONLINE,
  ONLINE_DUE,
  WINNING,
} from '../../_testing/payment-fixture';
import { publicAuctionQueries } from '../publicAuctionQueries';
import { usePaymentDue } from '../usePaymentDue';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getOwnPaymentDue: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: { name: 'the client' }, API_URL: 'http://backend.test' }));

const reader = { reader: 'bela' as string | null, isKnown: true };
jest.mock('../useReader', () => ({ useReader: () => reader }));

const readDue = jest.mocked(getOwnPaymentDue);

const TAKES_PART = recordWith('NA', {
  [TERMS]: 'COMPLETED',
  [ONLINE]: 'PENDING',
  [OFFLINE]: 'PENDING',
});

interface Read {
  record?: OwnParticipant | null;
  stepId?: string;
  auction?: Auction;
  client?: QueryClient;
}

function paymentDue({
  record = TAKES_PART,
  stepId = ONLINE,
  auction = auctionWithPayments(),
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
}: Read = {}) {
  const entry = entryOf(checklistOf(auction, record, NOW), stepId)!;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => usePaymentDue(auction, entry), { wrapper }).result;
}

const aMoment = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  reader.reader = 'bela';
  reader.isKnown = true;
  readDue.mockReset().mockResolvedValue(ONLINE_DUE);
});

describe('someone the step is open for', () => {
  test('reads what is due for that step of that auction from the backend', async () => {
    const due = paymentDue();

    expect(due.current.kind).toBe('LOADING');
    await waitFor(() => expect(due.current.kind).toBe('DUE'));

    expect(readDue).toHaveBeenCalledTimes(1);
    expect(readDue).toHaveBeenCalledWith({ name: 'the client' }, 'a1', ONLINE);
    if (due.current.kind !== 'DUE') throw new Error('Nothing due was read.');
    expect(due.current.payment.total).toBe('₹818.00');
    expect(due.current.payment.heads.map((head) => head.amount)).toEqual([
      '₹500.00',
      '₹200.00',
      '₹100.00',
      '₹18.00',
    ]);
  });

  test('until it is known who reads, nothing of a person’s own is read', async () => {
    reader.isKnown = false;

    const due = paymentDue();

    await aMoment();
    expect(readDue).not.toHaveBeenCalled();
    expect(due.current.kind).toBe('LOADING');
  });

  test('what is due is kept under the reader: another person reads their own', () => {
    expect(publicAuctionQueries.paymentDue('a1', ONLINE, 'bela').queryKey).toEqual([
      'visible-auctions',
      'payment-due',
      'bela',
      'a1',
      ONLINE,
    ]);
  });

  test('a refusal is a problem, and it can be read again', async () => {
    readDue.mockRejectedValueOnce(new Error('no answer'));

    const due = paymentDue();
    await waitFor(() => expect(due.current.kind).toBe('PROBLEM'));
    if (due.current.kind !== 'PROBLEM') throw new Error('No problem was told.');
    expect(due.current.problem).toEqual(new Error('no answer'));

    due.current.readAgain();

    await waitFor(() => expect(due.current.kind).toBe('DUE'));
    expect(readDue).toHaveBeenCalledTimes(2);
  });

  test('where the answer names no currency, the auction’s is the one', async () => {
    readDue.mockResolvedValue({ ...ONLINE_DUE, currency: null });
    const auction = auctionWithPayments({ settings: { currency: 'USD', timeZone: 'UTC' } });

    const due = paymentDue({ auction });

    await waitFor(() => expect(due.current.kind).toBe('DUE'));
    if (due.current.kind !== 'DUE') throw new Error('Nothing due was read.');
    expect(due.current.payment.total).toBe('$818.00');
  });
});

describe('someone the step is not open for', () => {
  test('a visitor reads the heads as the auction defines them, and the backend is not asked', async () => {
    const due = paymentDue({ record: null });

    await aMoment();
    expect(readDue).not.toHaveBeenCalled();
    if (due.current.kind !== 'DEFINED') throw new Error('The heads were not read.');
    expect(due.current.heads.map((head) => [head.name, head.amount])).toEqual([
      ['EMD', '₹500.00'],
      ['Bid security', '2% of the opening price'],
      ['Participation fee', '₹100.00'],
      ['GST', '18% of Participation fee'],
    ]);
  });

  test('the winner’s payment, for a participant nobody has awarded: a share of the winning price', async () => {
    const due = paymentDue({ stepId: WINNING });

    await aMoment();
    expect(readDue).not.toHaveBeenCalled();
    if (due.current.kind !== 'DEFINED') throw new Error('The heads were not read.');
    expect(due.current.heads).toEqual([
      expect.objectContaining({
        amount: '100% of the winning price',
        terms: 'Returned if you win but don’t complete the purchase.',
      }),
    ]);
  });

  test('the words follow the auction: its currency, and a supply where the auctioneer buys', async () => {
    const auction = auctionWithPayments({
      settings: { currency: 'USD', timeZone: 'UTC' },
      direction: { REVERSE: 'Reverse' },
    });

    const due = paymentDue({ record: null, auction });

    if (due.current.kind !== 'DEFINED') throw new Error('The heads were not read.');
    expect(due.current.heads[0]!.amount).toBe('$500.00');
    expect(due.current.heads[1]!.terms).toContain('Returned after you complete the supply.');
  });
});
