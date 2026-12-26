import type { ReactNode } from 'react';
import { ApiProblem, confirmStep, rejectStep, type Participant } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import type { StepDetail } from '../../_lib/participant-detail';
import { auctionViewQueries } from '../auctionViewQueries';
import { participantQueries } from '../participantQueries';
import { useStepReview } from '../useStepReview';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  confirmStep: jest.fn(),
  rejectStep: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn() },
}));

const confirmed = jest.mocked(confirmStep);
const rejected = jest.mocked(rejectStep);

const ASHA = {
  id: 'p1',
  name: 'Asha Rao',
  username: 'asha.rao',
  invitation: { status: { NA: 'Not Applicable' } },
} as unknown as Participant;

const DEPOSIT = {
  stepId: 's1',
  name: 'Earnest money deposit',
  phase: 'PRE_AUCTION',
  state: 'SUBMITTED',
} as StepDetail;
const WINNING_AMOUNT = {
  ...DEPOSIT,
  stepId: 's9',
  name: 'Winning amount',
  phase: 'POST_AUCTION',
} as StepDetail;

function refusal(status: number, code: string, detail: string, violations?: object[]): ApiProblem {
  return new ApiProblem({
    status,
    code,
    title: 'Refused',
    detail,
    violations,
  } as ConstructorParameters<typeof ApiProblem>[0]);
}

const ACTED_ON_MEANWHILE = refusal(
  409,
  'step-review-needs-submission',
  'Only a submitted step is confirmed or rejected, and this one is Completed',
);
const BAD_REASON = refusal(
  400,
  'method-argument-not-valid-exception',
  'Request validation failed',
  [{ field: 'reason', message: 'A reason has 5 to 255 characters' }],
);
const BROKEN = refusal(500, 'internal-server-error', 'Something broke');

function setUp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useStepReview('a1'), { wrapper });
  return { result, invalidated };
}

const THE_PEOPLE = { queryKey: participantQueries.all('a1') };
const THE_VIEW = { queryKey: auctionViewQueries.of('a1') };

beforeEach(() => {
  jest.clearAllMocks();
  confirmed.mockResolvedValue(undefined);
  rejected.mockResolvedValue(undefined);
});

describe('confirming a step', () => {
  it('asks first, then confirms, says so and reads the participants again', async () => {
    const { result, invalidated } = setUp();

    act(() => result.current.ask('confirm', ASHA, DEPOSIT));
    expect(result.current.askedAbout).toEqual({
      action: 'confirm',
      participant: ASHA,
      step: DEPOSIT,
    });
    expect(confirmed).not.toHaveBeenCalled();

    await act(() => result.current.confirm());

    expect(confirmed).toHaveBeenCalledWith({}, 'a1', 'p1', 's1');
    expect(toast.success).toHaveBeenCalledWith('“Earnest money deposit” of Asha Rao is confirmed.');
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(invalidated).not.toHaveBeenCalledWith(THE_VIEW);
    expect(result.current.askedAbout).toBeNull();
  });

  it('reads the whole view again after a winner’s step: confirming the last one settles the auction', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('confirm', ASHA, WINNING_AMOUNT));

    await act(() => result.current.confirm());

    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('says in the backend’s sentence that someone acted on the step meanwhile, and reads the view again', async () => {
    confirmed.mockRejectedValue(ACTED_ON_MEANWHILE);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('confirm', ASHA, DEPOSIT));

    await act(() => result.current.confirm());

    expect(toast.error).toHaveBeenCalledWith(
      'Only a submitted step is confirmed or rejected, and this one is Completed',
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('says a failure nobody expected, and still reads again', async () => {
    confirmed.mockRejectedValue(BROKEN);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('confirm', ASHA, DEPOSIT));

    await act(() => result.current.confirm());

    expect(toast.error).toHaveBeenCalledWith('Something broke');
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('marks the step as busy while the backend is asked', async () => {
    let answer: () => void = () => undefined;
    confirmed.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)));
    const { result } = setUp();
    act(() => result.current.ask('confirm', ASHA, DEPOSIT));

    let running: Promise<void> = Promise.resolve();
    act(() => {
      running = result.current.confirm();
    });
    expect(result.current.busyStepId).toBe('s1');

    await act(async () => {
      answer();
      await running;
    });
    expect(result.current.busyStepId).toBeNull();
  });

  it('does nothing when no confirmation is open', async () => {
    const { result } = setUp();

    await act(() => result.current.confirm());

    expect(confirmed).not.toHaveBeenCalled();
  });
});

describe('rejecting a step', () => {
  it('sends the reason trimmed, says that the participant is emailed and has nothing left to ask', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('reject', ASHA, DEPOSIT));

    let isDone = false;
    await act(async () => {
      isDone = await result.current.reject('  The receipt is unreadable  ');
    });

    expect(rejected).toHaveBeenCalledWith({}, 'a1', 'p1', 's1', 'The receipt is unreadable');
    expect(toast.success).toHaveBeenCalledWith(
      '“Earnest money deposit” of Asha Rao is rejected. They are emailed the reason.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(isDone).toBe(true);
  });

  it('keeps the dialog on a refused reason and shows it at the field', async () => {
    rejected.mockRejectedValue(BAD_REASON);
    const { result } = setUp();
    act(() => result.current.ask('reject', ASHA, DEPOSIT));

    let isDone = true;
    await act(async () => {
      isDone = await result.current.reject('No');
    });

    expect(isDone).toBe(false);
    expect(result.current.reasonRefusal).toBe('A reason has 5 to 255 characters');
    expect(toast.error).not.toHaveBeenCalled();
    expect(result.current.askedAbout).not.toBeNull();
  });

  it('forgets a refused reason at the next try and when the dialog closes', async () => {
    rejected.mockRejectedValueOnce(BAD_REASON);
    const { result } = setUp();
    act(() => result.current.ask('reject', ASHA, DEPOSIT));
    await act(async () => {
      await result.current.reject('No');
    });

    await act(async () => {
      await result.current.reject('The receipt is unreadable');
    });
    expect(result.current.reasonRefusal).toBeNull();

    act(() => result.current.close());
    expect(result.current.askedAbout).toBeNull();
  });

  it('has nothing left to ask once the step was acted on meanwhile: said, and read again', async () => {
    rejected.mockRejectedValue(ACTED_ON_MEANWHILE);
    const { result, invalidated } = setUp();
    act(() => result.current.ask('reject', ASHA, DEPOSIT));

    let isDone = false;
    await act(async () => {
      isDone = await result.current.reject('The receipt is unreadable');
    });

    expect(isDone).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('this one is Completed'));
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('keeps the dialog, with what was typed, after a failure nobody expected', async () => {
    rejected.mockRejectedValue(BROKEN);
    const { result } = setUp();
    act(() => result.current.ask('reject', ASHA, DEPOSIT));

    let isDone = true;
    await act(async () => {
      isDone = await result.current.reject('The receipt is unreadable');
    });

    expect(isDone).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Something broke');
  });

  it('reads the whole view again after a winner’s step: a missed deadline can end the auction', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('reject', ASHA, WINNING_AMOUNT));

    await act(async () => {
      await result.current.reject('The receipt is unreadable');
    });

    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });
});
