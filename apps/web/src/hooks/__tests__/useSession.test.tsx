import { getSession, problemOfAnswer, problemOfNoAnswer, signOut } from '@oxneer/api';
import type { SessionInfo } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { toast } from '@oxneer/ui';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import type { ProblemRoutes } from '@/lib/problem-routing';
import { createQueryClient, SESSION_KEY } from '@/lib/query-client';

import { useSession, useSignOut } from '../useSession';

// The calls themselves are tested in packages/api, against recorded answers and the backend.
jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const readSession = jest.mocked(getSession);
const sendSignOut = jest.mocked(signOut);

function recordedProblem(file: string) {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

const asha = recordedAnswer('020-me-auctioneer.json').body as SessionInfo;
const notSignedIn = () => recordedProblem('189-me-not-signed-in.json');
const sessionEnded = () => recordedProblem('186-session-replaced.json');

let client: QueryClient;
let routes: jest.Mocked<ProblemRoutes>;

beforeEach(() => {
  routes = {
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  };
  client = createQueryClient(() => routes);
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useSession', () => {
  test('knows nothing while the first read is on its way', () => {
    readSession.mockReturnValue(new Promise(() => undefined));

    const { result } = renderHook(() => useSession(), { wrapper });

    expect(result.current).toMatchObject({ isLoading: true, user: null, isSignedIn: false });
  });

  test('gives the signed-in user', async () => {
    readSession.mockResolvedValue(asha);

    const { result } = renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.user?.username).toBe('probe.aucjduig');
    expect(result.current.isSignedIn).toBe(true);
  });

  test('a visitor is nobody, and nobody is sent to sign in for that', async () => {
    readSession.mockRejectedValue(notSignedIn());

    const { result } = renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current).toMatchObject({ user: null, isSignedIn: false, isError: false });
    expect(routes.notSignedIn).not.toHaveBeenCalled();
  });

  test('a session that ended is routed, with the backend’s reason', async () => {
    readSession.mockRejectedValue(sessionEnded());

    renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(routes.sessionEnded).toHaveBeenCalledTimes(1));
    expect(routes.sessionEnded).toHaveBeenCalledWith(expect.stringContaining('Session expired'));
  });

  test('says so when the session could not be read at all', async () => {
    readSession.mockRejectedValue(problemOfNoAnswer());
    client.setDefaultOptions({ queries: { retry: false } });

    const { result } = renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.user).toBeNull();
  });

  test('refresh reads again and gives who is signed in now', async () => {
    readSession.mockRejectedValueOnce(notSignedIn());
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    readSession.mockResolvedValue(asha);

    let signedIn: SessionInfo | null = null;
    await act(async () => {
      signedIn = await result.current.refresh();
    });

    expect(signedIn).toMatchObject({ username: 'probe.aucjduig' });
    await waitFor(() => expect(result.current.isSignedIn).toBe(true));
  });

  test('is read once for every component that asks', async () => {
    readSession.mockResolvedValue(asha);

    const { result } = renderHook(() => [useSession(), useSession(), useSession()], { wrapper });

    await waitFor(() => expect(result.current[2]?.isSignedIn).toBe(true));
    expect(readSession).toHaveBeenCalledTimes(1);
  });
});

describe('useSignOut', () => {
  beforeEach(() => {
    client.setQueryData(SESSION_KEY, asha);
    client.setQueryData(['users', 'list'], ['read for asha']);
  });

  function expectSignedOut(then: string) {
    expect(client.getQueryData(SESSION_KEY)).toBeNull();
    expect(client.getQueryData(['users', 'list'])).toBeUndefined();
    expect(replace).toHaveBeenCalledWith(then);
  }

  test('signs out, forgets what was read for the user, and shows the sign-in page', async () => {
    sendSignOut.mockResolvedValue(undefined);
    const { result } = renderHook(() => useSignOut(), { wrapper });

    act(() => result.current.signOut());

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expectSignedOut('/sign-in');
    await waitFor(() => expect(result.current.hasSignedOut).toBe(true));
  });

  test('shows the page it is told to', async () => {
    sendSignOut.mockResolvedValue(undefined);
    const { result } = renderHook(() => useSignOut('/'), { wrapper });

    act(() => result.current.signOut());

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expectSignedOut('/');
  });

  test('a session that is already gone is signed out as well, without a detour', async () => {
    sendSignOut.mockRejectedValue(sessionEnded());
    const { result } = renderHook(() => useSignOut(), { wrapper });

    act(() => result.current.signOut());

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expectSignedOut('/sign-in');
    expect(routes.sessionEnded).not.toHaveBeenCalled();
  });

  test('stays signed in and says so when the sign-out did not reach the server', async () => {
    sendSignOut.mockRejectedValue(problemOfNoAnswer());
    const { result } = renderHook(() => useSignOut(), { wrapper });

    act(() => result.current.signOut());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sign-out failed. Try again.'));
    expect(client.getQueryData(SESSION_KEY)).toEqual(asha);
    expect(replace).not.toHaveBeenCalled();
    expect(result.current.hasSignedOut).toBe(false);
  });
});
