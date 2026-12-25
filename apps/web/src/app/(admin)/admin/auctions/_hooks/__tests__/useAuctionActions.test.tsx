import type { ReactNode } from 'react';
import { cancelAuction, deleteAuction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { auctionIn, newQueryClient, notedRoutes, refused } from '../../testing/auction-testing';
import { auctionQueries } from '../auctionQueries';
import { useAuctionActions } from '../useAuctionActions';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  cancelAuction: jest.fn(),
  deleteAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const cancelled = jest.mocked(cancelAuction);
const deleted = jest.mocked(deleteAuction);

// As the backend answered them (recorded in packages/api/src/auction-setup/__tests__/answers).
const ALREADY_CANCELLED = refused(409, 'auction-already-cancelled', 'Auction is already cancelled');
const FROZEN = refused(409, 'auction-setup-frozen', 'Auction update not allowed at this stage');
const ACCESS_DENIED = refused(403, 'authorization-denied-exception', 'Access Denied');

const PUBLISHED = auctionIn('PUBLISHED');
const DRAFT = auctionIn('DRAFT');
const routes = notedRoutes();
let client: QueryClient;
let readAgain: jest.SpyInstance;

beforeEach(() => {
  jest.resetAllMocks();
  client = newQueryClient(routes);
  readAgain = jest.spyOn(client, 'invalidateQueries');
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
  cancelled.mockResolvedValue(undefined);
  deleted.mockResolvedValue(undefined);
});

afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

function renderActions() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useAuctionActions(), { wrapper }).result;
}

const auctionsWereReadAgain = () =>
  expect(readAgain).toHaveBeenCalledWith({ queryKey: auctionQueries.all });

describe('cancelling', () => {
  test('sends the reason, says so, and reads the auctions again', async () => {
    const actions = renderActions();

    let done = false;
    await act(async () => {
      done = await actions.current.cancel(PUBLISHED, 'The item is no longer available');
    });

    expect(done).toBe(true);
    expect(cancelled).toHaveBeenCalledWith(
      expect.anything(),
      PUBLISHED.id,
      'The item is no longer available',
    );
    expect(toast.success).toHaveBeenCalledWith('Cancelled “Vintage watch”');
    auctionsWereReadAgain();
  });

  test('a refusal is said in the platform’s sentence, and the auctions are read again', async () => {
    cancelled.mockRejectedValue(ALREADY_CANCELLED);
    const actions = renderActions();

    let done = true;
    await act(async () => {
      done = await actions.current.cancel(PUBLISHED, 'The item is no longer available');
    });

    expect(done).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Auction is already cancelled');
    expect(toast.success).not.toHaveBeenCalled();
    auctionsWereReadAgain();
  });

  test('the row is busy while the call runs, and free again afterwards', async () => {
    let finish: () => void = () => undefined;
    cancelled.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const actions = renderActions();

    let running: Promise<boolean> = Promise.resolve(false);
    act(() => {
      running = actions.current.cancel(PUBLISHED, 'The item is no longer available');
    });
    await waitFor(() => expect(actions.current.busyIds.has(PUBLISHED.id)).toBe(true));

    await act(async () => {
      finish();
      await running;
    });
    expect(actions.current.busyIds.has(PUBLISHED.id)).toBe(false);
  });
});

describe('deleting', () => {
  test('deletes, says so, and reads the auctions again', async () => {
    const actions = renderActions();

    let done = false;
    await act(async () => {
      done = await actions.current.remove(DRAFT);
    });

    expect(done).toBe(true);
    expect(deleted).toHaveBeenCalledWith(expect.anything(), DRAFT.id);
    expect(toast.success).toHaveBeenCalledWith('Deleted “Vintage watch”');
    auctionsWereReadAgain();
  });

  test('an auction published meanwhile: the platform’s sentence', async () => {
    deleted.mockRejectedValue(FROZEN);
    const actions = renderActions();

    await act(async () => {
      await actions.current.remove(DRAFT);
    });

    expect(toast.error).toHaveBeenCalledWith('Auction update not allowed at this stage');
  });

  test('a permission that is gone is said once, by the app', async () => {
    deleted.mockRejectedValue(ACCESS_DENIED);
    const actions = renderActions();

    let done = true;
    await act(async () => {
      done = await actions.current.remove(DRAFT);
    });

    expect(done).toBe(false);
    expect(routes.accessDenied).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });
});
