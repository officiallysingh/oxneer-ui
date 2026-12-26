import type { ReactNode } from 'react';
import {
  getAuctionResult,
  getParticipant,
  type Auction,
  type AuctionStatusName,
} from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { useParticipantDetail } from '../useParticipantDetail';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getParticipant: jest.fn(),
  getAuctionResult: jest.fn(),
  listAuctionSteps: jest.fn().mockResolvedValue([]),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ viewer: { can: () => true } }),
}));

const WINNER = {
  id: 'p1',
  name: 'Asha Rao',
  username: 'asha.rao',
  invitation: { status: { NA: 'Not Applicable' } },
  stepProgress: [
    {
      stepId: 's9',
      stepType: { POST_AUCTION_PAYMENT_STEP: 'Payment' },
      state: { PENDING: 'Pending' },
      awardId: 'w1',
      history: [],
    },
  ],
};
const RESULT_WITH_A_MISSED_STEP = {
  settlements: [
    {
      participantId: 'p1',
      steps: [{ stepId: 's9', name: 'Winning amount', missed: true, progress: { awardId: 'w1' } }],
    },
  ],
};

const auctionIn = (status: AuctionStatusName) =>
  ({ id: 'a1', status: { type: { [status]: status } }, settings: {} }) as unknown as Auction;

function setUp(status: AuctionStatusName) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(({ auction }: { auction: Auction }) => useParticipantDetail(auction, 'p1'), {
    wrapper,
    initialProps: { auction: auctionIn(status) },
  });
}

beforeEach(() => {
  jest.mocked(getParticipant).mockResolvedValue(WINNER as never);
  jest.mocked(getAuctionResult).mockResolvedValue(RESULT_WITH_A_MISSED_STEP as never);
});

describe('useParticipantDetail', () => {
  it('calls a winner’s step missed as the result of an awarded auction says', async () => {
    const { result } = setUp('AWARDED');

    await waitFor(() => expect(result.current.steps[0]?.missed).toBe(true));
  });

  it('forgets what the result said once the auction is no longer awarded: nothing is missed on an ended auction', async () => {
    const { result, rerender } = setUp('AWARDED');
    await waitFor(() => expect(result.current.steps[0]?.missed).toBe(true));

    rerender({ auction: auctionIn('UNFULFILLED') });

    expect(result.current.steps[0]?.missed).toBe(false);
  });
});
