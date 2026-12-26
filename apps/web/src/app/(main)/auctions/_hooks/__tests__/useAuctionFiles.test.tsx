import type { ReactNode } from 'react';
import { ApiProblem, getSession, listFiles, type SessionInfo, type StoredFile } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { SESSION_KEY } from '@/lib/query-client';

import { publicAuctionQueries } from '../publicAuctionQueries';
import { useAuctionFiles } from '../useAuctionFiles';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  listFiles: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn() }) }));

const read = jest.mocked(listFiles);
const readSession = jest.mocked(getSession);

const PICTURE: StoredFile = { id: 'p1', fileName: 'front.png', type: 'IMAGE' };
const BROCHURE: StoredFile = { id: 'd1', fileName: 'brochure.pdf', type: 'DOCUMENT' };
const UNREACHABLE = new ApiProblem({
  status: 0,
  code: 'network-error',
  title: 'No connection',
  detail: 'The server could not be reached',
});

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function signIn(username: string | null) {
  client.setQueryData(SESSION_KEY, username ? { username, permissions: [] } : null);
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  signIn(null);
  read.mockReset();
  readSession.mockReset();
});

afterEach(() => client.clear());

describe('useAuctionFiles', () => {
  it('reads the files at the auction’s own address, and gives them in groups', async () => {
    read.mockResolvedValue([PICTURE, BROCHURE]);

    const { result } = renderHook(() => useAuctionFiles('a1', true), { wrapper });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.files).toEqual({ pictures: [], videos: [], documents: [] });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(read).toHaveBeenCalledWith({}, { address: '/api/v1/auctions/a1/blobs' });
    expect(result.current.place).toEqual({ address: '/api/v1/auctions/a1/blobs' });
    expect(result.current.files).toEqual({
      pictures: [PICTURE],
      videos: [],
      documents: [BROCHURE],
    });
    expect(result.current.problem).toBeNull();
  });

  it('asks for nothing while the auction itself is not shown, and is not loading', async () => {
    const { result, rerender } = renderHook(({ isShown }) => useAuctionFiles('a1', isShown), {
      wrapper,
      initialProps: { isShown: false },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(read).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);

    read.mockResolvedValue([PICTURE]);
    rerender({ isShown: true });

    await waitFor(() => expect(result.current.files.pictures).toEqual([PICTURE]));
  });

  it('waits until it is known who looks', async () => {
    client.removeQueries({ queryKey: SESSION_KEY });
    let answerSession: (user: SessionInfo | null) => void = () => {};
    readSession.mockReturnValue(new Promise((resolve) => (answerSession = resolve)) as never);
    read.mockResolvedValue([PICTURE]);

    const { result } = renderHook(() => useAuctionFiles('a1', true), { wrapper });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(read).not.toHaveBeenCalled();

    await act(async () =>
      answerSession({ username: 'bela', permissions: [] } as unknown as SessionInfo),
    );

    await waitFor(() => expect(result.current.files.pictures).toEqual([PICTURE]));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('says a read that failed, and reads again when asked', async () => {
    read.mockRejectedValue(UNREACHABLE);
    const { result } = renderHook(() => useAuctionFiles('a1', true), { wrapper });
    await waitFor(() => expect(result.current.problem).toBe(UNREACHABLE));
    expect(result.current.isLoading).toBe(false);

    read.mockResolvedValue([BROCHURE]);
    act(() => result.current.readAgain());

    await waitFor(() => expect(result.current.files.documents).toEqual([BROCHURE]));
    expect(result.current.problem).toBeNull();
  });

  it('keeps showing the files it read when a later read fails', async () => {
    client.setQueryDefaults(['visible-auctions'], { staleTime: 0 });
    read.mockResolvedValue([PICTURE]);
    const { result } = renderHook(() => useAuctionFiles('a1', true), { wrapper });
    await waitFor(() => expect(result.current.files.pictures).toEqual([PICTURE]));

    read.mockRejectedValue(UNREACHABLE);
    await act(() => client.refetchQueries({ queryKey: publicAuctionQueries.all }));
    const { queryKey } = publicAuctionQueries.files('a1', null);
    await waitFor(() => expect(client.getQueryState(queryKey)?.status).toBe('error'));

    expect(result.current.files.pictures).toEqual([PICTURE]);
    expect(result.current.problem).toBeNull();
  });

  it('reads for each person anew: a private auction’s files are theirs to see or not', async () => {
    read.mockResolvedValue([PICTURE]);
    const { result } = renderHook(() => useAuctionFiles('a1', true), { wrapper });
    await waitFor(() => expect(result.current.files.pictures).toEqual([PICTURE]));

    read.mockResolvedValue([]);
    act(() => signIn('bela'));

    await waitFor(() => expect(result.current.files.pictures).toEqual([]));
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('does not read the files again under the screen: nothing changes them once published', () => {
    const options = publicAuctionQueries.files('a1', null);

    expect(options.refetchInterval).toBeUndefined();
    expect(options.staleTime).toBe(5 * 60_000);
  });
});
