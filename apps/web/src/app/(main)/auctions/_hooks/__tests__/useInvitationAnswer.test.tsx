import type { ReactNode } from 'react';
import { acceptInvitation, ApiProblem, declineInvitation, type OwnParticipant } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { publicAuctionQueries } from '../publicAuctionQueries';
import { useDeclineInvitation } from '../useDeclineInvitation';
import { useInvitationAnswer } from '../useInvitationAnswer';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  acceptInvitation: jest.fn(),
  declineInvitation: jest.fn(),
}));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() },
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const sendAccept = jest.mocked(acceptInvitation);
const sendDecline = jest.mocked(declineInvitation);

const problem = (status: number, code: string, detail = code) =>
  new ApiProblem({ status, code, title: code, detail });

function invited(code: string | null = '482913'): OwnParticipant {
  return {
    id: 'p1',
    emailId: 'indu@oxneer.test',
    invitation: { status: { INVITED: 'Invited' }, code },
  } as unknown as OwnParticipant;
}

let client: QueryClient;
/** How often what is read of the auctions was called stale. */
let readAgain: jest.SpyInstance;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const answerOf = (record: OwnParticipant | null, linkCode: string | null = null) =>
  renderHook(
    (props: { record: OwnParticipant | null }) => useInvitationAnswer('a1', props.record, linkCode),
    {
      wrapper,
      initialProps: { record },
    },
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  readAgain = jest.spyOn(client, 'invalidateQueries');
  sendAccept.mockReset();
  sendDecline.mockReset();
  jest.mocked(toast.success).mockReset();
  jest.mocked(toast.error).mockReset();
  jest.mocked(toast.info).mockReset();
});

afterEach(() => client.clear());

const wasReadAgain = () =>
  expect(readAgain).toHaveBeenCalledWith({ queryKey: publicAuctionQueries.all });

describe('accepting an invitation', () => {
  test('knows the code of the record, and of the link where the record has none', () => {
    expect(answerOf(invited('111111'), '222222').result.current.knownCode).toBe('111111');
    expect(answerOf(invited(null), '222222').result.current.knownCode).toBe('222222');
    expect(answerOf(invited(null)).result.current.knownCode).toBeNull();
  });

  test('sends the code, says so, and reads the auction and the record again', async () => {
    sendAccept.mockResolvedValue(undefined);
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('You accepted the invitation'));
    expect(sendAccept).toHaveBeenCalledWith({}, 'a1', '482913');
    wasReadAgain();
    expect(result.current.isAccepting).toBe(false);
  });

  test('says that it is accepting while the answer is on its way', async () => {
    let answer!: () => void;
    sendAccept.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));
    await waitFor(() => expect(result.current.isAccepting).toBe(true));
    await act(async () => answer());

    await waitFor(() => expect(result.current.isAccepting).toBe(false));
  });

  test('a wrong code is said where the code is typed, not in a message, and is not offered again', async () => {
    sendAccept.mockRejectedValue(problem(400, 'invitation-code-wrong', 'Invalid invitation code'));
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));

    await waitFor(() => expect(result.current.codeRefusal).toMatch(/^This code is not right\./));
    expect(result.current.knownCode).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
    wasReadAgain();
  });

  test('after a wrong code, the code of a record read anew is offered: the invitation was sent again', async () => {
    sendAccept.mockRejectedValue(problem(400, 'invitation-code-wrong'));
    const { result, rerender } = answerOf(invited('111111'));
    act(() => result.current.accept('111111'));
    await waitFor(() => expect(result.current.knownCode).toBeNull());

    rerender({ record: invited('222222') });

    expect(result.current.knownCode).toBe('222222');
  });

  test('a code refused before is never offered again, whatever was refused since', async () => {
    sendAccept.mockRejectedValue(problem(400, 'invitation-code-wrong'));
    const { result } = answerOf(invited(null), '222222');
    act(() => result.current.accept('222222'));
    await waitFor(() => expect(result.current.knownCode).toBeNull());

    // The person types another code, which is wrong too.
    act(() => result.current.accept('333333'));
    await waitFor(() => expect(sendAccept).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.isAccepting).toBe(false));

    expect(result.current.knownCode).toBeNull();
    expect(result.current.codeRefusal).toMatch(/^This code is not right\./);
  });

  test.each([
    [
      'invitation-expired',
      'This invitation has expired, and invitations to this auction are no longer sent.',
    ],
    [
      'invitation-already-cancelled',
      'This invitation was cancelled. Ask the auctioneer to invite you again.',
    ],
  ])(
    'a refusal is said in the page’s own sentence (%s), and the page reads again',
    async (code, text) => {
      sendAccept.mockRejectedValue(problem(409, code, 'The backend’s sentence'));
      const { result } = answerOf(invited());

      act(() => result.current.accept('482913'));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(text));
      expect(result.current.codeRefusal).toBeNull();
      expect(result.current.knownCode).toBe('482913');
      wasReadAgain();
    },
  );

  test('"accepted already" is news and no error', async () => {
    sendAccept.mockRejectedValue(problem(409, 'invitation-already-accepted'));
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));

    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith('You accepted this invitation already.'),
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('a refusal the page has no words for is said in the backend’s sentence', async () => {
    sendAccept.mockRejectedValue(problem(409, 'conflict', 'Something else is in the way'));
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Something else is in the way'));
  });

  test('a refusal the app routes is not said a second time here', async () => {
    sendAccept.mockRejectedValue(problem(401, 'unauthorized', 'Signed in elsewhere'));
    const { result } = answerOf(invited());

    act(() => result.current.accept('482913'));

    await waitFor(() => expect(result.current.isAccepting).toBe(false));
    await waitFor(() => expect(sendAccept).toHaveBeenCalled());
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('declining from the auction page', () => {
  test('is proven with the address and the code of the record', async () => {
    sendDecline.mockResolvedValue(undefined);
    const { result } = answerOf(invited());

    act(() => result.current.declining!.decline('Not interested this time'));

    await waitFor(() => expect(result.current.declining!.isDeclined).toBe(true));
    expect(sendDecline).toHaveBeenCalledWith({}, 'a1', {
      emailId: 'indu@oxneer.test',
      code: '482913',
      comments: 'Not interested this time',
    });
    wasReadAgain();
  });

  test('a decline refused because the invitation was sent again is said without a word of a link', async () => {
    sendDecline.mockRejectedValue(problem(400, 'invitation-code-wrong'));
    const { result } = answerOf(invited('482913'));

    act(() => result.current.declining!.decline('Not interested this time'));

    await waitFor(() =>
      expect(result.current.declining!.refusal).toBe(
        'This invitation was sent again a moment ago. Decline once more.',
      ),
    );
  });

  test('is not offered where the record gives no code, or there is no record', () => {
    expect(answerOf(invited(null)).result.current.declining).toBeNull();
    expect(answerOf(null).result.current.declining).toBeNull();
  });
});

describe('useDeclineInvitation', () => {
  const PROOF = { emailId: 'indu@oxneer.test', code: '482913' };
  const declining = () => renderHook(() => useDeclineInvitation('a1', PROOF, 'LINK'), { wrapper });

  test('nothing is declined before the person declines', () => {
    const { result } = declining();

    expect(result.current).toMatchObject({
      isDeclining: false,
      isDeclined: false,
      wasDeclinedBefore: false,
      refusal: null,
    });
  });

  test('says that it is declining while the answer is on its way', async () => {
    let answer!: () => void;
    sendDecline.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { result } = declining();

    act(() => result.current.decline('Not interested this time'));
    await waitFor(() => expect(result.current.isDeclining).toBe(true));
    expect(result.current.isDeclined).toBe(false);
    await act(async () => answer());

    await waitFor(() => expect(result.current.isDeclining).toBe(false));
    expect(result.current.isDeclined).toBe(true);
  });

  test('a refusal is forgotten when the person starts over', async () => {
    sendDecline.mockRejectedValue(problem(409, 'invalid-invitation-status-to-decline'));
    const { result } = declining();
    act(() => result.current.decline('Not interested this time'));
    await waitFor(() => expect(result.current.refusal).not.toBeNull());

    act(() => result.current.forget());

    await waitFor(() => expect(result.current.refusal).toBeNull());
  });

  test('on the auction page a code that no longer works is said without a word of a link', async () => {
    sendDecline.mockRejectedValue(problem(400, 'invitation-code-wrong'));
    const { result } = renderHook(() => useDeclineInvitation('a1', PROOF, 'AUCTION_PAGE'), {
      wrapper,
    });

    act(() => result.current.decline('Not interested this time'));

    await waitFor(() =>
      expect(result.current.refusal).toBe(
        'This invitation was sent again a moment ago. Decline once more.',
      ),
    );
  });

  test('an invitation declined before is declined, and no failure', async () => {
    sendDecline.mockRejectedValue(problem(409, 'invitation-already-declined'));
    const { result } = declining();

    act(() => result.current.decline('Not interested this time'));

    await waitFor(() => expect(result.current.isDeclined).toBe(true));
    expect(result.current.wasDeclinedBefore).toBe(true);
    expect(result.current.refusal).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('a refusal is said in the page’s own sentence where the person declines, not in a message', async () => {
    sendDecline.mockRejectedValue(problem(400, 'invitation-code-wrong', 'Invalid invitation code'));
    const { result } = declining();

    act(() => result.current.decline('Not interested this time'));

    await waitFor(() =>
      expect(result.current.refusal).toMatch(/^This invitation could not be declined/),
    );
    expect(result.current.isDeclined).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
    wasReadAgain();
  });

  test('a refusal the page has no words for is said in the backend’s sentence', async () => {
    sendDecline.mockRejectedValue(problem(0, 'network-error', 'The server could not be reached'));
    const { result } = declining();

    act(() => result.current.decline('Not interested this time'));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('The server could not be reached'),
    );
    expect(result.current.refusal).toBeNull();
    expect(result.current.isDeclined).toBe(false);
  });
});
