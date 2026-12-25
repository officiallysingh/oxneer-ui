import type { ReactNode } from 'react';
import { getAuction, type Auction, type Versioned } from '@oxneer/api';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { auctionIn, newQueryClient, refused } from '../../testing/auction-testing';
import { auctionSetupQueries } from '../auctionSetupQueries';
import { useAuctionToSetUp } from '../useAuctionToSetUp';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readAuction = jest.mocked(getAuction);

const at = (etag: string, title: string): Versioned<Auction> => ({
  data: { ...auctionIn('DRAFT', title), id: 'a1' },
  etag,
});

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const openIt = () => renderHook(() => useAuctionToSetUp('a1'), { wrapper }).result;

beforeEach(() => {
  jest.resetAllMocks();
  client = newQueryClient();
});

afterEach(() => client.clear());

describe('the auction the wizard opens with', () => {
  test('is the one read for this visit', async () => {
    readAuction.mockResolvedValue(at('"3"', 'Vintage watch'));
    const opening = openIt();

    expect(opening.current.opened).toBeNull();
    await waitFor(() => expect(opening.current.opened?.etag).toBe('"3"'));
  });

  test('is never what an earlier visit left behind: the wizard waits for the read', async () => {
    client.setQueryData(auctionSetupQueries.auction('a1').queryKey, at('"3"', 'As it was'));
    readAuction.mockResolvedValue(at('"4"', 'Changed since'));
    const opening = openIt();

    expect(opening.current.opened).toBeNull();
    await waitFor(() => expect(opening.current.opened?.etag).toBe('"4"'));
    expect(opening.current.opened?.data.title).toBe('Changed since');
  });

  test('stays the one it opened with: a later read, or one that fails, takes nothing away', async () => {
    readAuction.mockResolvedValue(at('"3"', 'Vintage watch'));
    const opening = openIt();
    await waitFor(() => expect(opening.current.opened?.etag).toBe('"3"'));

    readAuction.mockRejectedValue(refused(500, 'internal-server-error', 'Try again'));
    await client.refetchQueries({ queryKey: auctionSetupQueries.auction('a1').queryKey });

    expect(opening.current.opened?.etag).toBe('"3"');
  });

  test('a read that fails before the wizard opened is told, with the way to read again', async () => {
    client.setQueryData(auctionSetupQueries.auction('a1').queryKey, at('"3"', 'As it was'));
    readAuction.mockRejectedValue(refused(404, 'not-found', 'No such auction'));
    const opening = openIt();

    await waitFor(() => expect(opening.current.problem).not.toBeNull());
    expect(opening.current.opened).toBeNull();
  });
});
