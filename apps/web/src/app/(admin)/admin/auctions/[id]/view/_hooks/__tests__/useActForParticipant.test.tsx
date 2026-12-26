import type { ReactNode } from 'react';
import {
  acceptLatePayment,
  ApiProblem,
  changeStepFor,
  completeStepFor,
  declareDefault,
  declineLatePayment,
  skipStepFor,
  type Participant,
  type StepEntry,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import type { StepDetail } from '../../_lib/participant-detail';
import { auctionViewQueries } from '../auctionViewQueries';
import { participantQueries } from '../participantQueries';
import { useActForParticipant } from '../useActForParticipant';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  completeStepFor: jest.fn(),
  changeStepFor: jest.fn(),
  skipStepFor: jest.fn(),
  acceptLatePayment: jest.fn(),
  declineLatePayment: jest.fn(),
  declareDefault: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn() },
}));

const completed = jest.mocked(completeStepFor);
const changed = jest.mocked(changeStepFor);
const skipped = jest.mocked(skipStepFor);
const accepted = jest.mocked(acceptLatePayment);
const declined = jest.mocked(declineLatePayment);
const defaulted = jest.mocked(declareDefault);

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
  state: 'PENDING',
} as StepDetail;
const WINNING_AMOUNT = {
  ...DEPOSIT,
  stepId: 's9',
  name: 'Winning amount',
  phase: 'POST_AUCTION',
} as StepDetail;

const PAYMENT: StepEntry = {
  id: 's1',
  type: 'PRE_AUCTION_PAYMENT_STEP',
  reference: 'Cheque 004512',
  paidAt: '2026-12-02T10:30:00+05:30',
  receiptBlobIds: [],
};

type Violation = { field: string | null; message: string };
const refusal = (status: number, code: string, detail: string, violations: Violation[] = []) =>
  new ApiProblem({ status, code, title: 'Refused', detail, violations });

function setUp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useActForParticipant('a1'), { wrapper });
  return { result, invalidated };
}

const THE_PEOPLE = { queryKey: participantQueries.all('a1') };
const THE_VIEW = { queryKey: auctionViewQueries.of('a1') };

beforeEach(() => {
  jest.clearAllMocks();
  for (const sent of [completed, changed, skipped, accepted, declined, defaulted]) {
    sent.mockResolvedValue(undefined);
  }
});

describe('completing a step for a participant', () => {
  it('sends nothing when it is asked about, and the entry when it is saved', async () => {
    const { result, invalidated } = setUp();

    act(() => result.current.ask('complete', ASHA, DEPOSIT));
    expect(completed).not.toHaveBeenCalled();

    await act(() => result.current.save(PAYMENT));

    expect(result.current.askedAbout).toBeNull();
    expect(completed).toHaveBeenCalledWith({}, 'a1', 'p1', PAYMENT);
    expect(changed).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(
      '“Earnest money deposit” is completed for Asha Rao. They are emailed.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
    expect(invalidated).not.toHaveBeenCalledWith(THE_VIEW);
  });

  it('reads the whole view again after a winner’s step: recording the last one settles the auction', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('complete', ASHA, WINNING_AMOUNT));

    await act(() => result.current.save(PAYMENT));

    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('keeps the dialog with each refused field, and reads nothing again', async () => {
    completed.mockRejectedValue(
      refusal(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        { field: 'paidAt', message: 'The time paid must not be in the future' },
      ]),
    );
    const { result, invalidated } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));

    await act(() => result.current.save(PAYMENT));

    expect(result.current.refusal).toEqual({
      kind: 'fields',
      fields: { paidAt: 'The time paid must not be in the future' },
      text: null,
    });
    expect(result.current.askedAbout).not.toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
    expect(invalidated).not.toHaveBeenCalled();
  });

  it('keeps the dialog and says in it that a payment waits for an earlier step', async () => {
    completed.mockRejectedValue(
      refusal(
        409,
        'payment-awaits-earlier-steps',
        'Complete Bidder profile before making this payment',
      ),
    );
    const { result } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));

    await act(() => result.current.save(PAYMENT));

    expect(result.current.askedAbout).not.toBeNull();
    expect(result.current.refusal).toEqual({
      kind: 'blocked',
      text: 'Complete Bidder profile before making this payment',
    });
  });

  it('forgets a refusal when the entry is sent again', async () => {
    completed.mockRejectedValueOnce(
      refusal(409, 'payment-awaits-earlier-steps', 'Complete Bidder profile first'),
    );
    const { result } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));
    await act(() => result.current.save(PAYMENT));

    await act(() => result.current.save(PAYMENT));

    expect(result.current.refusal).toBeNull();
    expect(completed).toHaveBeenCalledTimes(2);
  });

  it('says in the backend’s sentence that the step was done meanwhile, closes the dialog and reads the view again', async () => {
    completed.mockRejectedValue(
      refusal(409, 'workflow-step-already-completed', 'This step is already completed'),
    );
    const { result, invalidated } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));

    await act(() => result.current.save(PAYMENT));

    expect(result.current.askedAbout).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('This step is already completed');
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
    expect(completed).toHaveBeenCalledTimes(1);
  });

  it('keeps what was entered after a failure nobody expected', async () => {
    completed.mockRejectedValue(refusal(500, 'internal-server-error', 'Something broke'));
    const { result } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));

    await act(() => result.current.save(PAYMENT));

    expect(result.current.askedAbout).not.toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Something broke');
  });
});

describe('changing a step for a participant', () => {
  it('sends the entry as a change', async () => {
    const { result } = setUp();
    act(() => result.current.ask('change', ASHA, { ...DEPOSIT, state: 'SUBMITTED' }));

    await act(() => result.current.save(PAYMENT));

    expect(changed).toHaveBeenCalledWith({}, 'a1', 'p1', PAYMENT);
    expect(completed).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(
      '“Earnest money deposit” of Asha Rao is changed. They are emailed.',
    );
  });
});

describe('a plain question', () => {
  it.each([
    ['skip', skipped, '“Earnest money deposit” is skipped for Asha Rao. They are emailed.'],
    [
      'acceptLate',
      accepted,
      'The payment of Asha Rao is accepted: “Earnest money deposit” is completed.',
    ],
    ['declineLate', declined, 'The payment of Asha Rao is declined: it is a refund due.'],
  ] as const)('%s is sent once answered, and the dialog is closed', async (action, sent, said) => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask(action, ASHA, DEPOSIT));
    expect(sent).not.toHaveBeenCalled();

    await act(() => result.current.answer());

    expect(sent).toHaveBeenCalledWith({}, 'a1', 'p1', 's1');
    expect(toast.success).toHaveBeenCalledWith(said);
    expect(result.current.askedAbout).toBeNull();
    expect(invalidated).toHaveBeenCalledWith(THE_PEOPLE);
  });

  it('says a refused skip in the backend’s sentence and reads the view again', async () => {
    skipped.mockRejectedValue(
      refusal(409, 'workflow-step-already-skipped', 'This step is already skipped'),
    );
    const { result, invalidated } = setUp();
    act(() => result.current.ask('skip', ASHA, DEPOSIT));

    await act(() => result.current.answer());

    expect(toast.error).toHaveBeenCalledWith('This step is already skipped');
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('says why held money was not taken: its question has closed, so no dialog can', async () => {
    accepted.mockRejectedValue(
      refusal(
        409,
        'payment-awaits-earlier-steps',
        'Complete Bidder profile before making this payment',
      ),
    );
    const { result, invalidated } = setUp();
    act(() => result.current.ask('acceptLate', ASHA, DEPOSIT));

    await act(() => result.current.answer());

    expect(toast.error).toHaveBeenCalledWith('Complete Bidder profile before making this payment');
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
    expect(result.current.refusal).toBeNull();
  });

  it('says a refusal of ending the auction that its question has no place for', async () => {
    defaulted.mockRejectedValue(
      refusal(
        409,
        'payment-awaits-earlier-steps',
        'Complete Bidder profile before making this payment',
      ),
    );
    const { result } = setUp();
    act(() => result.current.ask('declareDefault', ASHA, WINNING_AMOUNT));

    let canClose = true;
    await act(async () => {
      canClose = await result.current.endAuction();
    });

    expect(toast.error).toHaveBeenCalledWith('Complete Bidder profile before making this payment');
    expect(canClose).toBe(false);
  });

  it('names what is on its way, so that its button shows it and no other', async () => {
    let finish: () => void = () => undefined;
    declined.mockReturnValue(
      new Promise<undefined>((resolve) => (finish = () => resolve(undefined))),
    );
    const { result } = setUp();
    act(() => result.current.ask('declineLate', ASHA, DEPOSIT));

    let answered: Promise<void> = Promise.resolve();
    act(() => {
      answered = result.current.answer();
    });
    expect(result.current.busyAction).toBe('declineLate');

    await act(async () => {
      finish();
      await answered;
    });
    expect(result.current.busyAction).toBeNull();
  });

  it('sends nothing for an entry: that is saved, not answered', async () => {
    const { result } = setUp();
    act(() => result.current.ask('complete', ASHA, DEPOSIT));

    await act(() => result.current.answer());

    expect(completed).not.toHaveBeenCalled();
    expect(result.current.askedAbout).not.toBeNull();
  });
});

describe('ending the auction over a missed step', () => {
  it('declares the default, says so and reads the whole view again', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.ask('declareDefault', ASHA, WINNING_AMOUNT));

    let canClose = false;
    await act(async () => {
      canClose = await result.current.endAuction();
    });

    expect(canClose).toBe(true);
    expect(defaulted).toHaveBeenCalledWith({}, 'a1', 'p1', 's9');
    expect(toast.success).toHaveBeenCalledWith(
      'The auction ended as unfulfilled. Asha Rao is emailed.',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });

  it('says that the step was recorded meanwhile, and lets the dialog close', async () => {
    defaulted.mockRejectedValue(
      refusal(
        409,
        'auction-default-not-allowed',
        'Only an Awarded Auction can end unfulfilled, currently it is Settled',
      ),
    );
    const { result, invalidated } = setUp();
    act(() => result.current.ask('declareDefault', ASHA, WINNING_AMOUNT));

    let canClose = false;
    await act(async () => {
      canClose = await result.current.endAuction();
    });

    expect(canClose).toBe(true);
    expect(toast.error).toHaveBeenCalledWith(
      'Only an Awarded Auction can end unfulfilled, currently it is Settled',
    );
    expect(invalidated).toHaveBeenCalledWith(THE_VIEW);
  });
});
