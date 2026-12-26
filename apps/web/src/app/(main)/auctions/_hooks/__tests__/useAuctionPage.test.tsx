import type { ReactNode } from 'react';
import {
  ApiProblem,
  getOwnParticipant,
  getSession,
  getVisibleAuction,
  joinAuction,
  skipOwnStep,
  type SessionInfo,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { POLL } from '@/lib/polling';
import { SESSION_KEY } from '@/lib/query-client';

import { at, auctionWith, NOW, recordWith, TERMS, DEPOSIT } from '../../_testing/auction-fixture';
import { publicAuctionQueries } from '../publicAuctionQueries';
import { useAuctionPage, type AuctionPage } from '../useAuctionPage';
import { useJoinAuction } from '../useJoinAuction';
import { useSkipStep } from '../useSkipStep';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSession: jest.fn(),
  getVisibleAuction: jest.fn(),
  getOwnParticipant: jest.fn(),
  joinAuction: jest.fn(),
  skipOwnStep: jest.fn(),
}));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn() }) }));

const readAuction = jest.mocked(getVisibleAuction);
const readRecord = jest.mocked(getOwnParticipant);
const readSession = jest.mocked(getSession);
const sendJoin = jest.mocked(joinAuction);
const sendSkip = jest.mocked(skipOwnStep);

const problem = (status: number, code: string, detail = code) =>
  new ApiProblem({ status, code, title: code, detail });
const NOT_FOUND = problem(404, 'auction-not-found', 'Auction not found');
const UNREACHABLE = problem(0, 'network-error', 'The server could not be reached');

const TAKE_PART = 'platform.auction.participant';

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Signs a person in, or nobody: the session is read from the cache, never from the backend. */
function signIn(username: string | null, permissions: string[] = [TAKE_PART]) {
  client.setQueryData(SESSION_KEY, username ? { username, permissions } : null);
}

type Shown = Extract<AuctionPage, { kind: 'SHOWN' }>;

async function shownPage() {
  const view = renderHook(() => useAuctionPage('a1'), { wrapper });
  await waitFor(() => expect(view.result.current.kind).toBe('SHOWN'));
  return { ...view, shown: () => view.result.current as Shown };
}

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  // The auction and the record are always read anew; only the session is taken from the cache.
  client.setQueryDefaults(['visible-auctions'], { staleTime: 0 });
  signIn(null);
  readAuction.mockReset();
  readRecord.mockReset();
  readSession.mockReset();
  sendJoin.mockReset();
  sendSkip.mockReset();
  jest.mocked(toast.success).mockReset();
  jest.mocked(toast.error).mockReset();
  jest.mocked(toast.info).mockReset();
});

afterEach(() => {
  client.clear();
  jest.useRealTimers();
});

describe('useAuctionPage', () => {
  describe('for a visitor', () => {
    it('shows the auction with nobody’s record, and asks for none', async () => {
      readAuction.mockResolvedValue(auctionWith());

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      expect(result.current).toEqual({ kind: 'LOADING' });
      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));

      const shown = result.current as Shown;
      expect(readAuction).toHaveBeenCalledWith({}, 'a1');
      expect(shown.auction.id).toBe('a1');
      expect(shown.record).toBeNull();
      expect(shown.viewer).toEqual({ isSignedIn: false, mayTakePart: false });
      expect(shown.state).toEqual({ kind: 'VISITOR' });
      expect(shown.isStale).toBe(false);
      expect(readRecord).not.toHaveBeenCalled();
    });

    it('waits until it is known who looks, and then reads once', async () => {
      client.removeQueries({ queryKey: SESSION_KEY });
      let answerSession: (user: SessionInfo) => void = () => {};
      readSession.mockReturnValue(new Promise((resolve) => (answerSession = resolve)));
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(null);

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(result.current).toEqual({ kind: 'LOADING' });
      expect(readAuction).not.toHaveBeenCalled();
      expect(readRecord).not.toHaveBeenCalled();

      await act(async () =>
        answerSession({ username: 'bela', permissions: [TAKE_PART] } as unknown as SessionInfo),
      );

      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));
      expect(readAuction).toHaveBeenCalledTimes(1);
      expect(readRecord).toHaveBeenCalledTimes(1);
    });
  });

  describe('for someone signed in', () => {
    beforeEach(() => signIn('bela'));

    it('reads their record too, and says what the auction is to them', async () => {
      readAuction.mockResolvedValue(auctionWith({ myInvitation: { status: { NA: 'NA' } } }));
      readRecord.mockResolvedValue(
        recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' }),
      );

      const { shown } = await shownPage();

      expect(readRecord).toHaveBeenCalledWith({}, 'a1');
      expect(shown().viewer).toEqual({ isSignedIn: true, mayTakePart: true });
      expect(shown().record?.id).toBe('p1');
      expect(shown().state).toEqual({ kind: 'STEPS_OPEN' });
    });

    it('with no record they can join', async () => {
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(null);

      const { shown } = await shownPage();

      expect(shown().record).toBeNull();
      expect(shown().state).toEqual({ kind: 'CAN_JOIN', announced: false });
    });

    it('keeps the places up until the record is read: "Join" never shows to someone who joined', async () => {
      readAuction.mockResolvedValue(auctionWith());
      let answerRecord: (record: ReturnType<typeof recordWith>) => void = () => {};
      readRecord.mockReturnValue(new Promise((resolve) => (answerRecord = resolve)));

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await waitFor(() => expect(readAuction).toHaveBeenCalled());
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(result.current).toEqual({ kind: 'LOADING' });

      await act(async () =>
        answerRecord(recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' })),
      );

      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));
      expect((result.current as Shown).state).toEqual({ kind: 'READY' });
    });

    it('an account that may not take part has no record to ask for', async () => {
      signIn('asha', ['auctions.read']);
      readAuction.mockResolvedValue(auctionWith());

      const { shown } = await shownPage();

      expect(readRecord).not.toHaveBeenCalled();
      expect(shown().viewer).toEqual({ isSignedIn: true, mayTakePart: false });
      expect(shown().state).toEqual({ kind: 'CANNOT_TAKE_PART' });
    });

    it('reads for each person anew: what one read is not shown to the next', async () => {
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(
        recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' }),
      );
      const { result, shown } = await shownPage();
      expect(shown().state).toEqual({ kind: 'READY' });

      readRecord.mockResolvedValue(null);
      act(() => signIn('chetan'));

      await waitFor(() =>
        expect((result.current as Shown).state).toEqual({ kind: 'CAN_JOIN', announced: false }),
      );
      expect(readAuction).toHaveBeenCalledTimes(2);
    });
  });

  describe('an auction the backend does not show', () => {
    it('is gone, with nothing shown before', async () => {
      readAuction.mockRejectedValue(NOT_FOUND);

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: false,
          isSignedIn: false,
          ending: null,
          hasNoRecord: false,
        }),
      );
      expect(readRecord).not.toHaveBeenCalled();
    });

    it('is gone for someone signed in, with what their record says of their invitation', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(recordWith('CANCELLED'));

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: false,
          isSignedIn: true,
          ending: { why: 'CANCELLED', reason: null },
          hasNoRecord: false,
        }),
      );
    });

    it('waits for the record before it says why: the auction’s refusal comes first', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      let answerRecord!: (record: ReturnType<typeof recordWith>) => void;
      readRecord.mockReturnValue(new Promise((resolve) => (answerRecord = resolve)));

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await waitFor(() => expect(readAuction).toHaveBeenCalled());
      await act(async () => {});

      expect(result.current).toEqual({ kind: 'LOADING' });

      await act(async () => answerRecord(recordWith('DECLINED')));

      await waitFor(() =>
        expect(result.current).toMatchObject({ kind: 'GONE', ending: { why: 'DECLINED' } }),
      );
    });

    it('is gone without a reason where the record could not be read, and does not wait for it', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockRejectedValue(UNREACHABLE);

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: false,
          isSignedIn: true,
          ending: null,
          hasNoRecord: false,
        }),
      );
    });

    it('someone with no record is told nothing of an invitation', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(null);

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toMatchObject({ kind: 'GONE', ending: null, hasNoRecord: true }),
      );
    });

    it('an invitation past its time has expired, though the record still says invited', async () => {
      jest.useFakeTimers({ now: NOW });
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      const invited = recordWith('INVITED');
      readRecord.mockResolvedValue({
        ...invited,
        invitation: { ...invited.invitation!, expiresAt: at(-1) },
      });

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toMatchObject({
          kind: 'GONE',
          ending: { why: 'EXPIRED', reason: null },
          hasNoRecord: false,
        }),
      );
    });

    it('when it goes under the page, the record is read once more and says why', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();
      expect(readRecord).toHaveBeenCalledTimes(1);

      // The auctioneer cancels the invitation: the auction is not shown at its next read.
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(recordWith('CANCELLED'));
      await act(() =>
        client.refetchQueries({ queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey }),
      );

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: true,
          isSignedIn: true,
          ending: { why: 'CANCELLED', reason: null },
          hasNoRecord: false,
        }),
      );
      expect(readRecord).toHaveBeenCalledTimes(2);
    });

    it('never says "has ended" on the word of a record read before the auction went', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();
      const seen: string[] = [];

      readAuction.mockRejectedValue(NOT_FOUND);
      let answerRecord!: (record: ReturnType<typeof recordWith>) => void;
      readRecord.mockReturnValue(new Promise((resolve) => (answerRecord = resolve)));
      await act(() =>
        client.refetchQueries({ queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey }),
      );
      await waitFor(() => expect(readRecord).toHaveBeenCalledTimes(2));
      seen.push(result.current.kind);
      await act(async () => answerRecord(recordWith('DECLINED')));
      await waitFor(() => expect(result.current.kind).toBe('GONE'));

      expect(seen).toEqual(['LOADING']);
      expect(result.current).toMatchObject({ ending: { why: 'DECLINED' } });
    });

    it('once it has said why the auction went, a later refusal of the same auction changes nothing: no wait, no read of the record', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const seen: string[] = [];
      const view = renderHook(
        () => {
          const page = useAuctionPage('a1');
          seen.push(page.kind);
          return page;
        },
        { wrapper },
      );
      await waitFor(() => expect(view.result.current.kind).toBe('SHOWN'));
      readAuction.mockRejectedValue(NOT_FOUND);
      const auctionKey = publicAuctionQueries.detail('a1', 'bela').queryKey;
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() => expect(view.result.current.kind).toBe('GONE'));
      await waitFor(() => expect(readRecord).toHaveBeenCalledTimes(2));
      seen.length = 0;

      // The window is looked at again, later: the auction is asked for once more, and refused once more.
      await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      // What the page would do about it, it would do within these moments.
      await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

      expect(readAuction).toHaveBeenCalledTimes(3);
      expect(seen).not.toContain('LOADING');
      expect(view.result.current.kind).toBe('GONE');
      expect(readRecord).toHaveBeenCalledTimes(2);
    });

    it('when the record cannot be read again, the page says that the auction is gone and does not wait', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();

      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockRejectedValue(UNREACHABLE);
      await act(() =>
        client.refetchQueries({ queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey }),
      );

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: true,
          isSignedIn: true,
          ending: null,
          hasNoRecord: false,
        }),
      );
    });

    it('an auction that came back and goes a second time has its record read again', async () => {
      signIn('bela');
      const invitedTo = auctionWith({
        myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) },
      });
      const auctionKey = publicAuctionQueries.detail('a1', 'bela').queryKey;
      readAuction.mockResolvedValue(invitedTo);
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();
      // Cancelled: the auction goes, and the record says why.
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(recordWith('CANCELLED'));
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() =>
        expect(result.current).toMatchObject({ kind: 'GONE', ending: { why: 'CANCELLED' } }),
      );
      // Invited again: the auction is shown again.
      readAuction.mockResolvedValue(invitedTo);
      readRecord.mockResolvedValue(recordWith('INVITED'));
      await act(() => client.refetchQueries({ queryKey: publicAuctionQueries.all }));
      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));
      const readsBefore = readRecord.mock.calls.length;

      // And declined by the person in another window: it goes again, for another reason.
      readAuction.mockRejectedValue(NOT_FOUND);
      let answerRecord!: (record: ReturnType<typeof recordWith>) => void;
      readRecord.mockReturnValue(new Promise((resolve) => (answerRecord = resolve)));
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() => expect(readRecord).toHaveBeenCalledTimes(readsBefore + 1));

      // The record in hand says "invited", from before: the page waits for the one being read.
      expect(result.current.kind).toBe('LOADING');
      await act(async () => answerRecord(recordWith('DECLINED')));
      await waitFor(() =>
        expect(result.current).toMatchObject({ kind: 'GONE', ending: { why: 'DECLINED' } }),
      );
      expect(readRecord).toHaveBeenCalledTimes(readsBefore + 1);
    });

    it('a read asked for the first time the auction went does not end the wait of the second time', async () => {
      signIn('bela');
      const invitedTo = auctionWith({
        myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) },
      });
      const auctionKey = publicAuctionQueries.detail('a1', 'bela').queryKey;
      const neverAnswered = new Promise<never>(() => {});
      readAuction.mockResolvedValue(invitedTo);
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();
      // It goes, and the record is being read.
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockReturnValue(neverAnswered);
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() => expect(readRecord).toHaveBeenCalledTimes(2));
      // It comes back before that read answered,
      readAuction.mockResolvedValue(invitedTo);
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));

      // and goes again: the new read takes the place of the first, which ends without an answer.
      readAuction.mockRejectedValue(NOT_FOUND);
      await act(() => client.refetchQueries({ queryKey: auctionKey }));
      await waitFor(() => expect(readRecord).toHaveBeenCalledTimes(3));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30));
      });

      expect(result.current.kind).toBe('LOADING');
    });

    it('an invitation not answered whose auction is not shown has expired, whatever this device’s clock says', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      const invited = recordWith('INVITED');
      // By this device's clock the invitation still stands for an hour: the clock is behind.
      const inAnHour = new Date(Date.now() + 60 * 60_000).toISOString();
      readRecord.mockResolvedValue({
        ...invited,
        invitation: { ...invited.invitation!, expiresAt: inAnHour },
      });

      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });

      await waitFor(() =>
        expect(result.current).toMatchObject({
          kind: 'GONE',
          ending: { why: 'EXPIRED', reason: null },
        }),
      );
    });

    it('says that it is gone as soon as the record is read again, not at the next tick of the clock', async () => {
      jest.useFakeTimers({ now: NOW });
      signIn('bela');
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(null);
      const { result } = await shownPage();

      // The auction ends for someone who has no record: the record reads the same again.
      readAuction.mockRejectedValue(NOT_FOUND);
      await act(async () => {
        void client.refetchQueries({
          queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey,
        });
        await jest.advanceTimersByTimeAsync(POLL.clock / 4);
      });

      expect(result.current).toMatchObject({ kind: 'GONE', wasShown: true, hasNoRecord: true });
    });

    it('a record from before that could not be read again is not taken for an expired invitation', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      readRecord.mockResolvedValue(recordWith('INVITED'));
      const { result } = await shownPage();

      // The auctioneer cancelled the invitation, and the record cannot be read to say so.
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockRejectedValue(problem(500, 'internal-server-error', 'Fault'));
      await act(() =>
        client.refetchQueries({ queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey }),
      );
      await waitFor(() => expect(result.current.kind).toBe('GONE'));

      expect(result.current).toMatchObject({ ending: null, hasNoRecord: false });
    });

    it('a record that already says why does not make the page wait when the auction goes', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(
        auctionWith({ myInvitation: { status: { INVITED: 'Invited' }, expiresAt: at(1) } }),
      );
      // The person declined, and the record was read before the auction's refusal arrived.
      readRecord.mockResolvedValue(recordWith('DECLINED'));
      const seen: string[] = [];
      const view = renderHook(
        () => {
          const page = useAuctionPage('a1');
          seen.push(page.kind);
          return page;
        },
        { wrapper },
      );
      await waitFor(() => expect(view.result.current.kind).toBe('SHOWN'));
      seen.length = 0;

      readAuction.mockRejectedValue(NOT_FOUND);
      await act(() =>
        client.refetchQueries({ queryKey: publicAuctionQueries.detail('a1', 'bela').queryKey }),
      );
      await waitFor(() =>
        expect(view.result.current).toMatchObject({ kind: 'GONE', ending: { why: 'DECLINED' } }),
      );

      expect(seen).not.toContain('LOADING');
    });

    it('looking at the window again does not ask for an auction that is not shown, nor for the record behind it', async () => {
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(recordWith('DECLINED'));
      const seen: string[] = [];
      const view = renderHook(
        () => {
          const page = useAuctionPage('a1');
          seen.push(page.kind);
          return page;
        },
        { wrapper },
      );
      await waitFor(() => expect(view.result.current.kind).toBe('GONE'));
      seen.length = 0;

      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
      focusManager.setFocused(undefined);

      expect(seen).not.toContain('LOADING');
      expect(readAuction).toHaveBeenCalledTimes(1);
      expect(readRecord).toHaveBeenCalledTimes(1);
    });

    it('the record behind a page that shows no auction is not read again and again', async () => {
      jest.useFakeTimers({ now: NOW });
      signIn('bela');
      readAuction.mockRejectedValue(NOT_FOUND);
      readRecord.mockResolvedValue(recordWith('REVOKED'));
      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await waitFor(() => expect(result.current.kind).toBe('GONE'));
      const readsOfTheRecord = readRecord.mock.calls.length;

      await act(() => jest.advanceTimersByTimeAsync(POLL.steps * 3));

      expect(readRecord).toHaveBeenCalledTimes(readsOfTheRecord);
    });

    it('is known to have ended when the page showed it until now', async () => {
      readAuction.mockResolvedValue(auctionWith());
      const { result } = await shownPage();

      readAuction.mockRejectedValue(NOT_FOUND);
      await act(() => client.refetchQueries({ queryKey: publicAuctionQueries.all }));

      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'GONE',
          wasShown: true,
          isSignedIn: false,
          ending: null,
          hasNoRecord: false,
        }),
      );
    });
  });

  describe('a read that fails', () => {
    it('with nothing read before, is the page’s problem, and can be read again', async () => {
      readAuction.mockRejectedValue(UNREACHABLE);
      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await waitFor(() => expect(result.current.kind).toBe('PROBLEM'));
      const failed = result.current as Extract<AuctionPage, { kind: 'PROBLEM' }>;
      expect(failed.problem).toBe(UNREACHABLE);

      readAuction.mockResolvedValue(auctionWith());
      act(() => failed.readAgain());

      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));
    });

    it('of the record alone is the page’s problem too: without it the state is not known', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockRejectedValue(UNREACHABLE);
      const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
      await waitFor(() => expect(result.current.kind).toBe('PROBLEM'));

      readRecord.mockResolvedValue(null);
      act(() => (result.current as Extract<AuctionPage, { kind: 'PROBLEM' }>).readAgain());

      await waitFor(() => expect(result.current.kind).toBe('SHOWN'));
    });

    it('after the auction was shown leaves it shown, and says that it is what was read last', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(null);
      const { shown } = await shownPage();
      expect(shown().isStale).toBe(false);

      readAuction.mockRejectedValue(UNREACHABLE);
      await act(() => client.refetchQueries({ queryKey: publicAuctionQueries.all }));

      await waitFor(() => expect(shown().isStale).toBe(true));
      expect(shown().kind).toBe('SHOWN');
      expect(shown().auction.id).toBe('a1');
    });

    it('of the record after it was shown is said the same way', async () => {
      signIn('bela');
      readAuction.mockResolvedValue(auctionWith());
      readRecord.mockResolvedValue(recordWith('NA'));
      const { shown } = await shownPage();

      readRecord.mockRejectedValue(UNREACHABLE);
      await act(() => client.refetchQueries({ queryKey: publicAuctionQueries.all }));

      await waitFor(() => expect(shown().isStale).toBe(true));
      expect(shown().record?.id).toBe('p1');
    });
  });

  describe('when the auction’s status moves under the page', () => {
    const SECOND = 1_000;
    const running = auctionWith({
      status: { type: { LIVE: 'Live' } },
      schedule: { startTime: at(-1), endTime: at(1) },
    });
    const withStatus = (name: string) =>
      auctionWith({
        status: { type: { [name]: name } },
        schedule: { startTime: at(-2), endTime: at(-1) },
      });

    async function watch(first = running) {
      jest.useFakeTimers({ now: NOW });
      readAuction.mockResolvedValue(first);
      const view = renderHook(() => useAuctionPage('a1'), { wrapper });
      await act(() => jest.advanceTimersByTimeAsync(100));
      return view;
    }
    const statusShown = (view: { result: { current: AuctionPage } }) =>
      Object.keys((view.result.current as Shown).auction.status.type)[0];

    it('reads the person’s record once at the start', async () => {
      signIn('bela');
      readRecord.mockResolvedValue(recordWith('NA'));

      await watch();

      expect(readRecord).toHaveBeenCalledTimes(1);
    });

    it('reads the record again at once: an award and an ending change it', async () => {
      signIn('bela');
      readRecord.mockResolvedValue(recordWith('NA'));
      const view = await watch();

      readAuction.mockResolvedValue(withStatus('AWARDED'));
      await act(() => jest.advanceTimersByTimeAsync(POLL.liveView + 100));

      expect(statusShown(view)).toBe('AWARDED');
      expect(readRecord).toHaveBeenCalledTimes(2);
    });

    it('reads the record again once the auction names the person: they joined elsewhere, or were added', async () => {
      signIn('bela');
      readRecord.mockResolvedValue(null);
      const view = await watch();
      expect(readRecord).toHaveBeenCalledTimes(1);

      readAuction.mockResolvedValue({
        ...running,
        myInvitation: { status: { ACCEPTED: 'Accepted' } },
      } as typeof running);
      readRecord.mockResolvedValue(recordWith('NA'));
      await act(() => jest.advanceTimersByTimeAsync(POLL.liveView + 100));

      expect(readRecord).toHaveBeenCalledTimes(2);
      expect((view.result.current as Shown).record).not.toBeNull();
    });

    it('asks for nobody’s record where there is none to read', async () => {
      const view = await watch();

      readAuction.mockResolvedValue(withStatus('CLOSED'));
      await act(() => jest.advanceTimersByTimeAsync(POLL.liveView + 100));

      expect(statusShown(view)).toBe('CLOSED');
      expect(readRecord).not.toHaveBeenCalled();
    });

    it.each(['FAILED', 'CANCELLED', 'SETTLED', 'UNFULFILLED'])(
      'once it is %s neither the auction nor the record is read again',
      async (ending) => {
        signIn('bela');
        readRecord.mockResolvedValue(recordWith('NA'));
        const view = await watch();
        readAuction.mockResolvedValue(withStatus(ending));
        await act(() => jest.advanceTimersByTimeAsync(POLL.liveView + 100));
        expect(statusShown(view)).toBe(ending);
        const auctionReads = readAuction.mock.calls.length;
        const recordReads = readRecord.mock.calls.length;

        await act(() => jest.advanceTimersByTimeAsync(120 * SECOND));

        expect(readAuction).toHaveBeenCalledTimes(auctionReads);
        expect(readRecord).toHaveBeenCalledTimes(recordReads);
      },
    );

    it.each(['CLOSED', 'AWARDED'])(
      'while it is %s both are still read: the award, and the winner’s steps, are to come',
      async (waiting) => {
        signIn('bela');
        readRecord.mockResolvedValue(recordWith('NA'));
        await watch(withStatus(waiting));
        expect(readRecord).toHaveBeenCalledTimes(1);

        await act(() => jest.advanceTimersByTimeAsync(POLL.steps + 100));

        expect(readAuction).toHaveBeenCalledTimes(2);
        expect(readRecord).toHaveBeenCalledTimes(2);
      },
    );

    it('after the close it reads every three seconds until the status has left “Live”', async () => {
      const closing = auctionWith({
        status: { type: { LIVE: 'Live' } },
        schedule: { startTime: at(-1), endTime: new Date(NOW - SECOND).toISOString() },
      });
      const view = await watch(closing);
      expect(readAuction).toHaveBeenCalledTimes(1);

      await act(() => jest.advanceTimersByTimeAsync(POLL.liveView + 100));
      expect(readAuction).toHaveBeenCalledTimes(2);
      readAuction.mockResolvedValue(withStatus('FAILED'));
      await act(() => jest.advanceTimersByTimeAsync(POLL.liveView));

      expect(readAuction).toHaveBeenCalledTimes(3);
      expect(statusShown(view)).toBe('FAILED');
    });
  });

  it('asks the clock whether a live auction’s entry has closed, and follows it', async () => {
    jest.useFakeTimers({ now: NOW });
    signIn('bela');
    const lateEntry = auctionWith({
      status: { type: { LIVE: 'Live' } },
      schedule: { startTime: at(-1), endTime: at(1) },
      entryClosesAt: new Date(NOW + 5_000).toISOString(),
    });
    readAuction.mockResolvedValue(lateEntry);
    readRecord.mockResolvedValue(null);

    const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
    await act(() => jest.advanceTimersByTimeAsync(100));
    expect((result.current as Shown).state).toEqual({ kind: 'CAN_JOIN', announced: false });

    await act(() => jest.advanceTimersByTimeAsync(6_000));

    expect((result.current as Shown).state).toEqual({
      kind: 'ENTRY_CLOSED',
      closedAt: lateEntry.entryClosesAt,
      isSignedIn: true,
    });
  });
});

describe('how often the auction page reads again', () => {
  const intervalOf = (data: unknown, error: unknown = null) => {
    const options = publicAuctionQueries.detail('a1', null);
    const interval = options.refetchInterval as (read: { state: unknown }) => number | false;
    return interval({ state: { data, error } });
  };
  const withStatus = (status: string, startsInHours = 2) =>
    auctionWith({
      status: { type: { [status]: status } },
      schedule: { startTime: at(startsInHours), endTime: at(startsInHours + 1) },
    });

  beforeEach(() => jest.useFakeTimers({ now: NOW }));

  it('every 30 seconds before the start, every 3 in its last minute and while it is live', () => {
    expect(intervalOf(withStatus('PUBLISHED'))).toBe(POLL.auctionView);
    expect(intervalOf(withStatus('PUBLISHED', 0.01))).toBe(POLL.liveView);
    expect(intervalOf(withStatus('LIVE', -1))).toBe(POLL.liveView);
  });

  it('slowly while the result waits or the winner settles, not at all once it is final', () => {
    expect(intervalOf(withStatus('CLOSED', -2))).toBe(POLL.auctionView);
    expect(intervalOf(withStatus('AWARDED', -2))).toBe(POLL.auctionView);
    expect(intervalOf(withStatus('SETTLED', -2))).toBe(false);
    expect(intervalOf(withStatus('FAILED', -2))).toBe(false);
    expect(intervalOf(withStatus('CANCELLED'))).toBe(false);
    expect(intervalOf(withStatus('UNFULFILLED', -2))).toBe(false);
  });

  it('not again once the backend has stopped showing the auction', () => {
    expect(intervalOf(withStatus('LIVE', -1), NOT_FOUND)).toBe(false);
    expect(intervalOf(undefined, NOT_FOUND)).toBe(false);
  });

  it('goes on after a read that got no answer', () => {
    expect(intervalOf(withStatus('LIVE', -1), UNREACHABLE)).toBe(POLL.liveView);
  });

  it('a record is read again every 30 seconds, no record is not', () => {
    const options = publicAuctionQueries.ownRecord('a1', 'bela');
    const interval = options.refetchInterval as (read: { state: unknown }) => number | false;

    expect(interval({ state: { data: recordWith('NA') } })).toBe(POLL.steps);
    expect(interval({ state: { data: null } })).toBe(false);
    expect(interval({ state: { data: undefined } })).toBe(false);
  });
});

describe('the checklist of the page', () => {
  // A step's deadline is asked of the clock: the fixture's auction starts two hours after NOW.
  beforeEach(() => jest.useFakeTimers({ now: NOW }));

  it('says what each step is to the person who looks', async () => {
    signIn('bela');
    readAuction.mockResolvedValue(auctionWith());
    readRecord.mockResolvedValue(recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' }));

    const { shown } = await shownPage();

    const [terms, deposit] = shown().checklist.before;
    expect(terms).toMatchObject({
      state: 'COMPLETED',
      work: { how: 'NONE', why: 'NOT_CHANGEABLE' },
    });
    expect(deposit).toMatchObject({ state: 'PENDING', work: { how: 'COMPLETE' } });
    expect(shown().checklist.after.map((entry) => entry.state)).toEqual([null]);
  });

  it('a visitor reads the steps with nothing to do about them', async () => {
    readAuction.mockResolvedValue(auctionWith());

    const { shown } = await shownPage();

    expect(shown().checklist.before.map((entry) => entry.work)).toEqual([
      { how: 'NONE', why: 'NOT_TAKING_PART' },
      { how: 'NONE', why: 'NOT_TAKING_PART' },
    ]);
  });

  it('closes a step at its deadline while the page is open, without a read', async () => {
    jest.useFakeTimers({ now: NOW });
    signIn('bela');
    const auction = auctionWith();
    // The deposit is due five seconds from now: two hours before the start, less five seconds.
    const dueInFiveSeconds = { ...auction.workflow![1]!, deadline: 'PT1H59M55S' };
    readAuction.mockResolvedValue({
      ...auction,
      workflow: [auction.workflow![0]!, dueInFiveSeconds],
    });
    readRecord.mockResolvedValue(recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' }));
    const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
    await act(() => jest.advanceTimersByTimeAsync(100));
    const deposit = () => (result.current as Shown).checklist.before[1]!;
    expect(deposit().work).toEqual({ how: 'COMPLETE' });
    const reads = readAuction.mock.calls.length;

    await act(() => jest.advanceTimersByTimeAsync(6_000));

    expect(deposit().work).toEqual({ how: 'NONE', why: 'DEADLINE_PASSED' });
    expect(readAuction).toHaveBeenCalledTimes(reads);
  });

  it('follows the auctioneer’s work on a step: the record is read again every 30 seconds', async () => {
    jest.useFakeTimers({ now: NOW });
    signIn('bela');
    readAuction.mockResolvedValue(auctionWith());
    readRecord.mockResolvedValue(
      recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'SUBMITTED' }),
    );
    const { result } = renderHook(() => useAuctionPage('a1'), { wrapper });
    await act(() => jest.advanceTimersByTimeAsync(100));
    const deposit = () => (result.current as Shown).checklist.before[1]!;
    expect(deposit().state).toBe('SUBMITTED');

    readRecord.mockResolvedValue(
      recordWith(
        'NA',
        { [TERMS]: 'COMPLETED', [DEPOSIT]: 'REJECTED' },
        { [DEPOSIT]: 'The receipt cannot be read' },
      ),
    );
    await act(() => jest.advanceTimersByTimeAsync(POLL.steps + 100));

    expect(deposit()).toMatchObject({
      state: 'REJECTED',
      rejectionReason: 'The receipt cannot be read',
      work: { how: 'COMPLETE' },
    });
  });
});

describe('useSkipStep', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));

  const OPTIONAL = { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' } as const;

  async function pageWithOptionalDeposit() {
    signIn('bela');
    const auction = auctionWith();
    const optional = { ...auction.workflow![1]!, mandatory: false };
    readAuction.mockResolvedValue({ ...auction, workflow: [auction.workflow![0]!, optional] });
    readRecord.mockResolvedValue(recordWith('NA', OPTIONAL));
    const page = await shownPage();
    const { result } = renderHook(() => useSkipStep('a1'), { wrapper });
    return { page, result };
  }

  it('skips the step, says that it can still be done, and reads the record again', async () => {
    const { page, result } = await pageWithOptionalDeposit();
    expect(page.shown().checklist.before[1]!.canSkip).toBe(true);
    sendSkip.mockResolvedValue(undefined);
    readRecord.mockResolvedValue(recordWith('NA', { ...OPTIONAL, [DEPOSIT]: 'SKIPPED' }));

    act(() => result.current.skip(DEPOSIT));

    await waitFor(() => expect(page.shown().checklist.before[1]!.state).toBe('SKIPPED'));
    expect(sendSkip).toHaveBeenCalledWith({}, 'a1', DEPOSIT);
    expect(toast.success).toHaveBeenCalledWith('Step skipped. You can still complete it.');
    expect(page.shown().checklist.before[1]!.canSkip).toBe(false);
    expect(result.current.skippingStepId).toBeNull();
  });

  it('names the step it is skipping while the backend has not answered', async () => {
    const { result } = await pageWithOptionalDeposit();
    let answer: () => void = () => {};
    sendSkip.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)));
    expect(result.current.skippingStepId).toBeNull();

    act(() => result.current.skip(DEPOSIT));

    await waitFor(() => expect(result.current.skippingStepId).toBe(DEPOSIT));
    await act(async () => answer());
    await waitFor(() => expect(result.current.skippingStepId).toBeNull());
  });

  it('a refusal is said in the backend’s sentence, and the record is read again: the step moved on', async () => {
    const { page, result } = await pageWithOptionalDeposit();
    const recordReads = readRecord.mock.calls.length;
    sendSkip.mockRejectedValue(
      problem(409, 'workflow-step-already-completed', 'This step is already completed'),
    );
    // The auctioneer completed it for them in the meantime.
    readRecord.mockResolvedValue(recordWith('NA', { ...OPTIONAL, [DEPOSIT]: 'COMPLETED' }));

    act(() => result.current.skip(DEPOSIT));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This step is already completed'));
    await waitFor(() => expect(page.shown().checklist.before[1]!.state).toBe('COMPLETED'));
    expect(readRecord.mock.calls.length).toBeGreaterThan(recordReads);
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('useJoinAuction', () => {
  beforeEach(() => signIn('bela'));

  it('joins, says so, and reads the auction and the record again', async () => {
    readAuction.mockResolvedValue(auctionWith());
    readRecord.mockResolvedValue(null);
    const page = await shownPage();
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });
    sendJoin.mockResolvedValue('p1');
    readRecord.mockResolvedValue(recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' }));

    act(() => result.current.join());

    await waitFor(() => expect(page.shown().state).toEqual({ kind: 'STEPS_OPEN' }));
    expect(sendJoin).toHaveBeenCalledWith({}, 'a1');
    expect(toast.success).toHaveBeenCalledWith('You’ve joined this auction');
    expect(readAuction).toHaveBeenCalledTimes(2);
    expect(result.current.isJoining).toBe(false);
  });

  it('a refusal is said in the page’s own sentence for its code, and the page reads again: the state moved on', async () => {
    readAuction.mockResolvedValue(auctionWith());
    readRecord.mockResolvedValue(null);
    await shownPage();
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });
    sendJoin.mockRejectedValue(
      problem(
        409,
        'auction-entry-closed',
        'This Auction can no longer be entered: its entry closed at 26 Dec, 2026 12:30PM IST',
      ),
    );

    act(() => result.current.join());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'This auction can no longer be entered: its entry has closed.',
      ),
    );
    await waitFor(() => expect(readAuction).toHaveBeenCalledTimes(2));
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('"you take part already" is news and no error, and the page reads the record that is there', async () => {
    readAuction.mockResolvedValue(auctionWith());
    readRecord.mockResolvedValue(null);
    const page = await shownPage();
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });
    sendJoin.mockRejectedValue(
      problem(409, 'participant-already-exists', 'Participant already exists'),
    );
    readRecord.mockResolvedValue(recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' }));

    act(() => result.current.join());

    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith('You already take part in this auction.'),
    );
    await waitFor(() => expect(page.shown().state).toEqual({ kind: 'STEPS_OPEN' }));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('a refusal the page has no words for is said in the backend’s sentence', async () => {
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });
    sendJoin.mockRejectedValue(problem(404, 'user-not-found', 'User not found'));

    act(() => result.current.join());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('User not found'));
  });

  it('a refusal the app routes is not said a second time here', async () => {
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });
    sendJoin.mockRejectedValue(problem(403, 'authorization-denied-exception', 'Access Denied'));

    act(() => result.current.join());

    await waitFor(() => expect(result.current.isJoining).toBe(false));
    await waitFor(() => expect(sendJoin).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('says that it is joining while the answer is on its way', async () => {
    let answer: (participantId: string) => void = () => {};
    sendJoin.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { result } = renderHook(() => useJoinAuction('a1'), { wrapper });

    act(() => result.current.join());
    await waitFor(() => expect(result.current.isJoining).toBe(true));
    await act(async () => answer('p1'));

    await waitFor(() => expect(result.current.isJoining).toBe(false));
  });
});
