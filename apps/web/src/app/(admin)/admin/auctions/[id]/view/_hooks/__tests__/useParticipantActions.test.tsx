import type { ReactNode } from 'react';
import {
  ApiProblem,
  cancelInvitation,
  inviteParticipant,
  removeParticipant,
  revokeParticipation,
  type InvitationStatusName,
  type Participant,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import { auctionViewQueries } from '../auctionViewQueries';
import { participantQueries } from '../participantQueries';
import { useParticipantActions } from '../useParticipantActions';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  cancelInvitation: jest.fn(),
  inviteParticipant: jest.fn(),
  removeParticipant: jest.fn(),
  revokeParticipation: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn() },
}));

const cancelled = jest.mocked(cancelInvitation);
const invited = jest.mocked(inviteParticipant);
const removed = jest.mocked(removeParticipant);
const revoked = jest.mocked(revokeParticipation);

function participant(status: InvitationStatusName, more: Partial<Participant> = {}): Participant {
  return {
    id: 'p1',
    name: 'Asha Rao',
    username: 'asha.rao',
    emailId: 'asha@example.com',
    invitation: { status: { [status]: status }, statusChangedAt: '2026-12-01T10:00:00Z' },
    stepProgress: [],
    ...more,
  } as unknown as Participant;
}

function refusal(status: number, code: string, detail: string, violations?: object[]): ApiProblem {
  return new ApiProblem({
    status,
    code,
    title: 'Refused',
    detail,
    violations,
  } as ConstructorParameters<typeof ApiProblem>[0]);
}

const ACCEPTED_MEANWHILE = refusal(
  409,
  'invitation-already-accepted',
  'Invitation already Accepted',
);
const BAD_REASON = refusal(
  400,
  'method-argument-not-valid-exception',
  'Request validation failed',
  [
    {
      field: 'comments',
      message: 'The reason for revoking a participation is 5 to 255 characters long',
    },
  ],
);
const NOT_PUBLISHED = refusal(
  409,
  'participation-revoke-auction-not-published',
  'A participation can be revoked only while the Auction is Published, currently it is Live',
);
const PAID = refusal(
  409,
  'participant-delete-payment-made',
  'A participant who has paid or reported a payment can’t be removed: the payment would leave the auction’s record',
);
const TOO_EARLY = refusal(
  429,
  'too-early-to-reinvite',
  'An invitation was sent to asha.rao recently. It can be sent again after 26 Dec, 2026 2:07PM IST',
);
const TOO_LATE = refusal(409, 'invite-too-late', 'Invitations are sent only until 19 Dec');
const BROKEN = refusal(500, 'internal-server-error', 'Something broke');
const NO_ACCESS = refusal(403, 'authorization-denied-exception', 'Access denied');

function setUp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useParticipantActions('a1'), { wrapper });
  return { result, invalidated };
}

const THE_PEOPLE = { queryKey: participantQueries.all('a1') };
const THE_VIEW = { queryKey: auctionViewQueries.of('a1') };

beforeEach(() => {
  jest.clearAllMocks();
  cancelled.mockResolvedValue(undefined);
  invited.mockResolvedValue({ id: 'p1', etag: null });
  removed.mockResolvedValue(undefined);
  revoked.mockResolvedValue(undefined);
});

describe('cancelling an invitation from the list', () => {
  it('asks first, then cancels, says so and reads the participants again', async () => {
    const { result, invalidated } = setUp();
    const asha = participant('INVITED');

    act(() => result.current.ask('cancelInvitation', asha));
    expect(result.current.askedAbout).toEqual({ action: 'cancelInvitation', participant: asha });
    expect(cancelled).not.toHaveBeenCalled();

    await act(() => result.current.cancelInvitation());

    expect(cancelled).toHaveBeenCalledWith({}, 'a1', 'p1');
    expect(toast.success).toHaveBeenCalledWith(
      'The invitation to Asha Rao is cancelled. They were not told.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(result.current.askedAbout).toBeNull();
  });

  it('says in its own words that the person accepted meanwhile, and reads the view again', async () => {
    cancelled.mockRejectedValue(ACCEPTED_MEANWHILE);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('cancelInvitation', participant('INVITED')));

    await act(() => result.current.cancelInvitation());

    expect(toast.error).toHaveBeenCalledWith(
      'Asha Rao accepted the invitation meanwhile and takes part. To take them out, revoke their participation.',
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
    expect(result.current.askedAbout).toBeNull();
  });
});

describe('revoking a participation from the list', () => {
  it('sends the reason without the space around it and resolves true: the dialog closes', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('revoke', participant('ACCEPTED')));

    let finished = false;
    await act(async () => {
      finished = await result.current.revoke('  The registration could not be verified ');
    });

    expect(revoked).toHaveBeenCalledWith({}, 'a1', 'p1', 'The registration could not be verified');
    expect(finished).toBe(true);
    expect(toast.success).toHaveBeenCalledWith(
      'The participation of Asha Rao is revoked. They are emailed the reason.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
  });

  it('keeps the dialog open with a refused reason at its field, and takes it away on the next try', async () => {
    revoked.mockRejectedValueOnce(BAD_REASON);
    const { result } = setUp();
    act(() => result.current.ask('revoke', participant('ACCEPTED')));

    let finished = true;
    await act(async () => {
      finished = await result.current.revoke('abcde');
    });

    expect(finished).toBe(false);
    expect(result.current.reasonRefusal).toBe(
      'The reason for revoking a participation is 5 to 255 characters long',
    );
    expect(toast.error).not.toHaveBeenCalled();

    await act(async () => {
      finished = await result.current.revoke('A better reason');
    });
    expect(finished).toBe(true);
    expect(result.current.reasonRefusal).toBeNull();
  });

  it('closes the dialog when the auction started meanwhile, with the backend’s sentence', async () => {
    revoked.mockRejectedValue(NOT_PUBLISHED);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('revoke', participant('NA')));

    let finished = false;
    await act(async () => {
      finished = await result.current.revoke('Not who they said they were');
    });

    expect(finished).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(NOT_PUBLISHED.detail);
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('keeps the dialog open after a failure nobody expected, and says it', async () => {
    revoked.mockRejectedValue(BROKEN);
    const { result } = setUp();
    act(() => result.current.ask('revoke', participant('NA')));

    let finished = true;
    await act(async () => {
      finished = await result.current.revoke('Not who they said they were');
    });

    expect(finished).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Something broke');
  });

  it('does not say twice what the app says itself', async () => {
    revoked.mockRejectedValue(NO_ACCESS);
    const { result } = setUp();
    act(() => result.current.ask('revoke', participant('NA')));

    await act(async () => {
      await result.current.revoke('Not who they said they were');
    });

    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('removing a participant from the list', () => {
  it('removes, says so and reads the participants again', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('remove', participant('DECLINED')));

    await act(() => result.current.remove());

    expect(removed).toHaveBeenCalledWith({}, 'a1', 'p1');
    expect(toast.success).toHaveBeenCalledWith('Asha Rao is removed from this auction.');
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(result.current.askedAbout).toBeNull();
  });

  it('says why someone who paid meanwhile stays', async () => {
    removed.mockRejectedValue(PAID);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('remove', participant('NA')));

    await act(() => result.current.remove());

    expect(toast.error).toHaveBeenCalledWith(PAID.detail);
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });
});

describe('sending again from the list', () => {
  it('sends at once, by username, without asking', async () => {
    const { result, invalidated } = setUp();

    await act(async () => result.current.ask('sendAgain', participant('CANCELLED')));

    expect(invited).toHaveBeenCalledWith({}, 'a1', { loginName: 'asha.rao', forceReInvite: false });
    expect(toast.success).toHaveBeenCalledWith(
      'Asha Rao is invited again: a new code is in their email.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(result.current.askedAbout).toBeNull();
  });

  it('names what was sent: an invitation again, a notice again', async () => {
    const { result } = setUp();

    await act(async () => result.current.ask('sendAgain', participant('INVITED')));
    await act(async () =>
      result.current.ask('sendAgain', participant('ANNOUNCED', { username: null, name: null })),
    );

    expect(toast.success).toHaveBeenNthCalledWith(
      1,
      'The invitation is sent to Asha Rao again, with a new code.',
    );
    expect(toast.success).toHaveBeenNthCalledWith(
      2,
      'The notice is sent to asha@example.com again.',
    );
    expect(invited).toHaveBeenLastCalledWith({}, 'a1', {
      loginName: 'asha@example.com',
      forceReInvite: false,
    });
  });

  it('asks before sending what was sent less than five minutes ago, and then sends it anyway', async () => {
    invited.mockRejectedValueOnce(TOO_EARLY);
    const { result } = setUp();
    const asha = participant('DECLINED');

    await act(async () => result.current.ask('sendAgain', asha));

    expect(toast.error).not.toHaveBeenCalled();
    expect(result.current.askedAbout).toEqual({
      action: 'sendAnyway',
      participant: asha,
      why: TOO_EARLY.detail,
    });

    await act(() => result.current.sendAnyway());

    expect(invited).toHaveBeenLastCalledWith({}, 'a1', {
      loginName: 'asha.rao',
      forceReInvite: true,
    });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(result.current.askedAbout).toBeNull();
  });

  it('says the backend’s sentence when invitations have closed, and reads the view again', async () => {
    invited.mockRejectedValue(TOO_LATE);
    const { result, invalidated } = setUp();

    await act(async () => result.current.ask('sendAgain', participant('INVITED')));

    expect(toast.error).toHaveBeenCalledWith(TOO_LATE.detail);
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });
});

describe('while an action runs', () => {
  it('names the participant it works on, so their row can show it', async () => {
    let finish: () => void = () => {};
    removed.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { result } = setUp();
    act(() => result.current.ask('remove', participant('DECLINED')));

    let running: Promise<void> = Promise.resolve();
    act(() => {
      running = result.current.remove();
    });
    expect(result.current.busyIds.has('p1')).toBe(true);

    await act(async () => {
      finish();
      await running;
    });
    expect(result.current.busyIds.has('p1')).toBe(false);
  });

  it('closing the dialog forgets the refused reason', async () => {
    revoked.mockRejectedValue(BAD_REASON);
    const { result } = setUp();
    act(() => result.current.ask('revoke', participant('NA')));
    await act(async () => {
      await result.current.revoke('abcde');
    });

    act(() => result.current.close());

    expect(result.current.askedAbout).toBeNull();
    expect(result.current.reasonRefusal).toBeNull();
  });
});
