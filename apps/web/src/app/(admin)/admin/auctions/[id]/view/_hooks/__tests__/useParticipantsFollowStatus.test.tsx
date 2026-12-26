import type { ReactNode } from 'react';
import type { Auction, AuctionStatusName } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';

import { participantQueries } from '../participantQueries';
import { useParticipantsFollowStatus } from '../useParticipantsFollowStatus';

const auctionIn = (status: AuctionStatusName) =>
  ({ id: 'a1', status: { type: { [status]: status } } }) as unknown as Auction;

function setUp(status: AuctionStatusName) {
  const queryClient = new QueryClient();
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { rerender } = renderHook(
    ({ auction }: { auction: Auction }) => useParticipantsFollowStatus(auction),
    { wrapper, initialProps: { auction: auctionIn(status) } },
  );
  return {
    invalidated,
    turnTo: (next: AuctionStatusName) => rerender({ auction: auctionIn(next) }),
  };
}

describe('useParticipantsFollowStatus', () => {
  it('reads nothing again while the status stays', () => {
    const { invalidated, turnTo } = setUp('AWARDED');

    turnTo('AWARDED');

    expect(invalidated).not.toHaveBeenCalled();
  });

  it('reads the participants once more when the status moves: what moved it moved a step', () => {
    const { invalidated, turnTo } = setUp('AWARDED');

    turnTo('SETTLED');

    expect(invalidated).toHaveBeenCalledTimes(1);
    expect(invalidated).toHaveBeenCalledWith({ queryKey: participantQueries.all('a1') });
  });
});
