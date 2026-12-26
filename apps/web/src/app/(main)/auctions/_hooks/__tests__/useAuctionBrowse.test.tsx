import type { ReactNode } from 'react';
import {
  ApiProblem,
  getSession,
  listVisibleAuctions,
  type Auction,
  type AuctionStatusName,
  type Page,
  type SessionInfo,
} from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { POLL } from '@/lib/polling';
import { SESSION_KEY } from '@/lib/query-client';

import { BROWSE_PAGE_SIZE, useAuctionBrowse, useAuctionPreview } from '../useAuctionBrowse';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  listVisibleAuctions: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn() }) }));

const read = jest.mocked(listVisibleAuctions);
const readSession = jest.mocked(getSession);

const UNREACHABLE = new ApiProblem({
  status: 0,
  code: 'network',
  title: 'No connection',
  detail: 'The server could not be reached',
});

/** Longer than the wait after the last key typed. */
const TYPING_HAS_STOPPED_MS = 400;

function auction(id: string, status: AuctionStatusName): Auction {
  return { id, title: id, status: { type: { [status]: status } } } as unknown as Auction;
}

function pageOf(auctions: Auction[], totalPages = 1, totalRecords = auctions.length) {
  return { content: auctions, page: { totalPages, totalRecords } } as Page<Auction>;
}

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Signs a person in, or nobody: the session is read from the cache, never from the backend. */
function signIn(username: string | null) {
  client.setQueryData(SESSION_KEY, username ? { username, permissions: [] } : null);
}

const lastQuery = () => read.mock.calls.at(-1)?.[1];

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  // The lists are always read anew; only the session is taken from the cache as it is.
  client.setQueryDefaults(['visible-auctions'], { staleTime: 0 });
  signIn(null);
  read.mockReset();
  readSession.mockReset();
});

afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

describe('useAuctionBrowse', () => {
  it('reads the first page with no filter set', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'PUBLISHED')], 3, 30));

    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(read).toHaveBeenCalledWith({}, { page: 0, size: BROWSE_PAGE_SIZE });
    expect(result.current.auctions.map((each) => each.id)).toEqual(['a']);
    expect(result.current.totalRecords).toBe(30);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.isFiltered).toBe(false);
    expect(result.current.problem).toBeNull();
  });

  it('reads a chosen filter at once, and begins at the first page again', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'PUBLISHED')], 5, 60));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    act(() => result.current.setPageIndex(2));
    await waitFor(() => expect(lastQuery()).toMatchObject({ page: 2 }));

    act(() => result.current.changeFilters({ direction: 'REVERSE' }));

    await waitFor(() => expect(lastQuery()).toMatchObject({ direction: 'REVERSE', page: 0 }));
    expect(result.current.pageIndex).toBe(0);
    expect(result.current.isFiltered).toBe(true);
  });

  it('reads the text only once the person has stopped typing', async () => {
    jest.useFakeTimers();
    read.mockResolvedValue(pageOf([auction('a', 'PUBLISHED')]));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await act(() => jest.advanceTimersByTimeAsync(0));
    const readsBefore = read.mock.calls.length;

    act(() => result.current.changeFilters({ search: 'wat' }));
    act(() => result.current.changeFilters({ search: 'watch' }));
    expect(result.current.filters.search).toBe('watch');
    expect(read.mock.calls.length).toBe(readsBefore);

    await act(() => jest.advanceTimersByTimeAsync(TYPING_HAS_STOPPED_MS));

    expect(read.mock.calls.length).toBe(readsBefore + 1);
    expect(lastQuery()).toMatchObject({ phrases: ['watch'], page: 0 });
  });

  it('clears every filter at once', async () => {
    read.mockResolvedValue(pageOf([]));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    act(() => result.current.changeFilters({ direction: 'FORWARD', categories: ['c1'] }));
    await waitFor(() => expect(lastQuery()).toMatchObject({ categories: ['c1'] }));

    act(() => result.current.clearFilters());

    await waitFor(() => expect(lastQuery()).toEqual({ page: 0, size: BROWSE_PAGE_SIZE }));
    expect(result.current.isFiltered).toBe(false);
  });

  it('keeps the cards on the screen while another page is on its way', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'PUBLISHED')], 3, 30));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let answer: (page: Page<Auction>) => void = () => {};
    read.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    act(() => result.current.setPageIndex(1));
    await waitFor(() => expect(lastQuery()).toMatchObject({ page: 1 }));

    expect(result.current.auctions.map((each) => each.id)).toEqual(['a']);
    expect(result.current.isLoading).toBe(false);
    // They are another page's cards, and the screen can say so.
    expect(result.current.isReadingAnother).toBe(true);

    await act(async () => answer(pageOf([auction('b', 'PUBLISHED')], 3, 30)));
    await waitFor(() => expect(result.current.auctions.map((each) => each.id)).toEqual(['b']));
    expect(result.current.isReadingAnother).toBe(false);
  });

  it('turns to the last page there is when the page shown is gone', async () => {
    read.mockImplementation((_api, query) =>
      Promise.resolve(
        query?.page === 2 ? pageOf([], 2, 20) : pageOf([auction('a', 'PUBLISHED')], 3, 30),
      ),
    );
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setPageIndex(2));

    await waitFor(() => expect(result.current.pageIndex).toBe(1));
  });

  it('says why nothing could be read, and has no cards to show', async () => {
    read.mockRejectedValue(UNREACHABLE);

    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.problem).toBe(UNREACHABLE));

    expect(result.current.hasCardsReadBefore).toBe(false);
    expect(result.current.auctions).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it('keeps the cards read before when a later read fails, and reads again when asked', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'LIVE')]));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    read.mockRejectedValue(UNREACHABLE);
    act(() => result.current.readAgain());

    await waitFor(() => expect(result.current.problem).toBe(UNREACHABLE));
    expect(result.current.hasCardsReadBefore).toBe(true);
    expect(result.current.auctions.map((each) => each.id)).toEqual(['a']);

    read.mockResolvedValue(pageOf([auction('b', 'LIVE')]));
    act(() => result.current.readAgain());

    await waitFor(() => expect(result.current.auctions.map((each) => each.id)).toEqual(['b']));
    expect(result.current.problem).toBeNull();
  });

  it('reads anew for another person: what one person read is never shown to the next', async () => {
    read.mockResolvedValue(pageOf([auction('public', 'PUBLISHED')]));
    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const readsAsVisitor = read.mock.calls.length;

    let answer: (page: Page<Auction>) => void = () => {};
    read.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    act(() => signIn('bela'));
    await waitFor(() => expect(read.mock.calls.length).toBe(readsAsVisitor + 1));

    // While that read is on its way: the cards of who read before are no stand-in for it.
    expect(result.current.auctions).toEqual([]);
    expect(result.current.isLoading).toBe(true);

    await act(async () =>
      answer(pageOf([auction('private', 'PUBLISHED'), auction('public', 'LIVE')])),
    );
    await waitFor(() =>
      expect(result.current.auctions.map((each) => each.id)).toEqual(['private', 'public']),
    );
    expect(read.mock.calls.length).toBe(readsAsVisitor + 1);
  });

  it('waits until it is known who reads, and then reads once', async () => {
    client.removeQueries({ queryKey: SESSION_KEY });
    let answerSession: (user: SessionInfo) => void = () => {};
    readSession.mockReturnValue(new Promise((resolve) => (answerSession = resolve)));
    read.mockResolvedValue(pageOf([auction('a', 'PUBLISHED')]));

    const { result } = renderHook(() => useAuctionBrowse(), { wrapper });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(read).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(true);

    await act(async () =>
      answerSession({ username: 'bela', permissions: [] } as unknown as SessionInfo),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(read).toHaveBeenCalledTimes(1);
  });

  describe('reads again by itself', () => {
    async function readsWithin(milliseconds: number, page: Page<Auction>): Promise<number> {
      jest.useFakeTimers();
      read.mockResolvedValue(page);
      renderHook(() => useAuctionBrowse(), { wrapper });
      await act(() => jest.advanceTimersByTimeAsync(0));
      const readsBefore = read.mock.calls.length;

      await act(() => jest.advanceTimersByTimeAsync(milliseconds));

      return read.mock.calls.length - readsBefore;
    }

    it('every 30 seconds while every card waits for its start', async () => {
      const farAhead = {
        ...auction('a', 'PUBLISHED'),
        schedule: { startTime: new Date(Date.now() + 86_400_000).toISOString() },
      } as Auction;

      expect(await readsWithin(POLL.adminList + 100, pageOf([farAhead]))).toBe(1);
    });

    it('every 5 seconds while a card is live', async () => {
      expect(await readsWithin(3 * POLL.liveList + 100, pageOf([auction('a', 'LIVE')]))).toBe(3);
    });

    it('every 30 seconds also with no auction to show: one may be published any time', async () => {
      expect(await readsWithin(POLL.adminList + 100, pageOf([]))).toBe(1);
    });
  });
});

describe('useAuctionPreview', () => {
  it('reads the first four auctions and the count of all', async () => {
    read.mockResolvedValue(pageOf([auction('a', 'LIVE'), auction('b', 'PUBLISHED')], 5, 18));

    const { result } = renderHook(() => useAuctionPreview(), { wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(read).toHaveBeenCalledWith({}, { page: 0, size: 4 });
    expect(result.current.auctions.map((each) => each.id)).toEqual(['a', 'b']);
    expect(result.current.totalRecords).toBe(18);
    expect(result.current.failed).toBe(false);
  });

  it('says so when nothing could be read', async () => {
    read.mockRejectedValue(UNREACHABLE);

    const { result } = renderHook(() => useAuctionPreview(), { wrapper });
    await waitFor(() => expect(result.current.failed).toBe(true));

    expect(result.current.auctions).toEqual([]);
  });
});
