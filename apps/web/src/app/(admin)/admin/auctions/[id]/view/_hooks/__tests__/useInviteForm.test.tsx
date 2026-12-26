import type { ReactNode } from 'react';
import { ApiProblem, inviteParticipant, type UserToInvite } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import { auctionViewQueries } from '../auctionViewQueries';
import { participantQueries } from '../participantQueries';
import { useInviteForm } from '../useInviteForm';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  inviteParticipant: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn() },
}));

const sent = jest.mocked(inviteParticipant);
const ASHA = { username: 'asha.rao', firstName: 'Asha', lastName: 'Rao' } as UserToInvite;

const SENT_RECENTLY = new ApiProblem({
  status: 429,
  code: 'too-early-to-reinvite',
  title: 'Too many requests',
  detail: 'An invitation was sent to asha.rao recently. It can be sent again after 10:05AM IST',
});
const TOO_LATE = new ApiProblem({
  status: 409,
  code: 'invite-too-late',
  title: 'Conflict',
  detail: 'Invitations are sent only until 20 Dec, 2026 10:00AM IST',
});
const BAD_MOBILE = new ApiProblem({
  status: 400,
  code: 'method-argument-not-valid-exception',
  title: 'Bad request',
  detail: 'Request validation failed',
  violations: [{ field: 'mobileNo', message: 'must match "^[6-9]\\d{9}$"' }],
});
const BROKEN = new ApiProblem({
  status: 500,
  code: 'internal-server-error',
  title: 'Error',
  detail: 'Something went wrong on our side',
});

function setUp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useInviteForm('a1'), { wrapper });
  return { result, invalidated };
}

beforeEach(() => {
  jest.clearAllMocks();
  sent.mockResolvedValue({ id: 'p1', etag: null } as Awaited<ReturnType<typeof inviteParticipant>>);
});

describe('useInviteForm', () => {
  it('names nobody to begin with', () => {
    const { result } = setUp();

    expect(result.current.canSend).toBe(false);
  });

  it('invites the picked user by username, says so, empties the form and reads the list again', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.change({ picked: ASHA }));

    await act(() => result.current.send());

    expect(sent).toHaveBeenCalledWith({}, 'a1', { loginName: 'asha.rao' });
    expect(toast.success).toHaveBeenCalledWith('Invitation sent to Asha Rao');
    expect(result.current.form).toEqual({ typed: '', picked: null, mobileNo: '' });
    expect(result.current.invited).toEqual(['Asha Rao']);
    expect(invalidated).toHaveBeenCalledWith({ queryKey: participantQueries.all('a1') });
  });

  it('invites a typed email with the mobile number given', async () => {
    const { result } = setUp();
    act(() => result.current.change({ typed: 'new.person@example.com', mobileNo: '9876500001' }));

    await act(() => result.current.send());

    expect(sent).toHaveBeenCalledWith({}, 'a1', {
      loginName: 'new.person@example.com',
      mobileNo: '9876500001',
    });
    expect(result.current.invited).toEqual(['new.person@example.com']);
  });

  it('offers to send anyway what was sent less than five minutes ago, and then forces it', async () => {
    const { result } = setUp();
    sent.mockRejectedValueOnce(SENT_RECENTLY);
    act(() => result.current.change({ picked: ASHA }));

    await act(() => result.current.send());

    expect(result.current.refusal).toEqual({ kind: 'send-anyway', text: SENT_RECENTLY.detail });
    expect(result.current.form.picked).toBe(ASHA);
    expect(toast.error).not.toHaveBeenCalled();

    await act(() => result.current.sendAnyway());

    expect(sent).toHaveBeenLastCalledWith({}, 'a1', { loginName: 'asha.rao', forceReInvite: true });
    expect(result.current.refusal).toBeNull();
    expect(result.current.invited).toEqual(['Asha Rao']);
  });

  it('says that invitations have closed and reads the auction again', async () => {
    const { result, invalidated } = setUp();
    sent.mockRejectedValueOnce(TOO_LATE);
    act(() => result.current.change({ picked: ASHA }));

    await act(() => result.current.send());

    expect(result.current.refusal).toEqual({ kind: 'closed', text: TOO_LATE.detail });
    expect(invalidated).toHaveBeenCalledWith({ queryKey: auctionViewQueries.of('a1') });
    expect(result.current.invited).toEqual([]);
  });

  it('puts a refused mobile number at its field, and takes it away when the person types on', async () => {
    const { result } = setUp();
    sent.mockRejectedValueOnce(BAD_MOBILE);
    act(() => result.current.change({ typed: 'new.person@example.com', mobileNo: '9876500001' }));

    await act(() => result.current.send());

    expect(result.current.fieldProblems.mobileNo).toBe(
      'Enter a valid 10-digit Indian mobile number.',
    );
    expect(toast.error).not.toHaveBeenCalled();

    act(() => result.current.change({ mobileNo: '9876500002' }));

    expect(result.current.fieldProblems).toEqual({});
  });

  it('says an unexpected problem in the backend’s sentence and keeps what was typed', async () => {
    const { result } = setUp();
    sent.mockRejectedValueOnce(BROKEN);
    act(() => result.current.change({ picked: ASHA }));

    await act(() => result.current.send());

    expect(toast.error).toHaveBeenCalledWith('Something went wrong on our side');
    expect(result.current.form.picked).toBe(ASHA);
  });

  it('does not list a person twice who was invited twice', async () => {
    const { result } = setUp();

    const inviteAsha = async () => {
      act(() => result.current.change({ picked: ASHA }));
      await act(() => result.current.send());
    };
    await inviteAsha();
    await inviteAsha();

    expect(result.current.invited).toEqual(['Asha Rao']);
  });
});
