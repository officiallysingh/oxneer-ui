import type { ReactNode } from 'react';
import { ApiProblem, cancelAuction, deleteAuction } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import { auctionQueries } from '../../../../_hooks/auctionQueries';
import { useAuctionViewActions } from '../useAuctionViewActions';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  cancelAuction: jest.fn(),
  deleteAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
jest.mock('@oxneer/ui', () => ({
  ...jest.requireActual('@oxneer/ui'),
  toast: { success: jest.fn(), error: jest.fn() },
}));

const cancelled = jest.mocked(cancelAuction);
const deleted = jest.mocked(deleteAuction);
const AUCTION = { id: 'a1', title: 'Office chairs' };

function refusal(status: number, code: string, detail: string, violations?: object[]): ApiProblem {
  return new ApiProblem({
    status,
    code,
    title: 'Refused',
    detail,
    violations,
  } as ConstructorParameters<typeof ApiProblem>[0]);
}

const ALREADY_CANCELLED = refusal(409, 'auction-already-cancelled', 'Auction is already cancelled');
const CHANGED = refusal(409, 'optimistic-locking-failure-exception', 'Technical words');
const BAD_REASON = refusal(
  400,
  'method-argument-not-valid-exception',
  'Request validation failed',
  [{ field: 'reason', message: 'A reason has 5 to 255 characters' }],
);
const FROZEN = refusal(409, 'auction-setup-frozen', 'Auction update not allowed at this stage');
const BROKEN = refusal(500, 'internal-server-error', 'Something broke');
const NO_ACCESS = refusal(403, 'authorization-denied-exception', 'Access denied');

function setUp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const onDeleted = jest.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useAuctionViewActions(AUCTION, onDeleted), { wrapper });
  return { result, invalidated, onDeleted };
}

beforeEach(() => {
  jest.clearAllMocks();
  cancelled.mockResolvedValue(undefined);
  deleted.mockResolvedValue(undefined);
});

describe('cancelling from the view', () => {
  it('sends the reason, says it is done and reads everything about auctions again', async () => {
    const { result, invalidated } = setUp();
    act(() => result.current.askToCancel());

    let finished = false;
    await act(async () => {
      finished = await result.current.cancel('The item was sold elsewhere');
    });

    expect(cancelled).toHaveBeenCalledWith({}, 'a1', 'The item was sold elsewhere');
    expect(finished).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Cancelled “Office chairs”');
    expect(invalidated).toHaveBeenCalledWith({ queryKey: auctionQueries.all });
  });

  it('cancelled by someone else meanwhile: the dialog has nothing left to ask, the sentence is said and the auction is read again', async () => {
    cancelled.mockRejectedValue(ALREADY_CANCELLED);
    const { result, invalidated } = setUp();
    act(() => result.current.askToCancel());

    let finished = false;
    await act(async () => {
      finished = await result.current.cancel('The item was sold elsewhere');
    });

    expect(finished).toBe(true);
    expect(toast.error).toHaveBeenCalledWith('Auction is already cancelled');
    expect(result.current.cancelRefusal).toBeNull();
    expect(invalidated).toHaveBeenCalledWith({ queryKey: auctionQueries.all });
  });

  it('changed at the same moment: the dialog stays and says to decide again, and the auction is read again', async () => {
    cancelled.mockRejectedValue(CHANGED);
    const { result, invalidated } = setUp();
    act(() => result.current.askToCancel());

    let finished = true;
    await act(async () => {
      finished = await result.current.cancel('The item was sold elsewhere');
    });

    expect(finished).toBe(false);
    expect(result.current.askedAbout).toBe('cancel');
    expect(result.current.cancelRefusal).toMatchObject({ kind: 'changed' });
    expect(toast.error).not.toHaveBeenCalled();
    expect(invalidated).toHaveBeenCalledWith({ queryKey: auctionQueries.all });
  });

  it('a refused reason stays in the dialog, and goes when the dialog is closed or the next try starts', async () => {
    cancelled.mockRejectedValueOnce(BAD_REASON);
    const { result } = setUp();
    act(() => result.current.askToCancel());

    await act(async () => {
      await result.current.cancel('Sold.');
    });
    expect(result.current.cancelRefusal).toEqual({
      kind: 'reason',
      text: 'A reason has 5 to 255 characters',
    });

    await act(async () => {
      await result.current.cancel('Sold elsewhere');
    });
    expect(result.current.cancelRefusal).toBeNull();

    cancelled.mockRejectedValueOnce(BROKEN);
    act(() => result.current.askToCancel());
    await act(async () => {
      await result.current.cancel('Sold elsewhere');
    });
    expect(result.current.cancelRefusal).toEqual({ kind: 'said', text: 'Something broke' });
    act(() => result.current.closeDialog());
    expect(result.current.cancelRefusal).toBeNull();
  });

  it('says nothing itself about what the app says', async () => {
    cancelled.mockRejectedValue(NO_ACCESS);
    const { result } = setUp();

    await act(async () => {
      await result.current.cancel('The item was sold elsewhere');
    });

    expect(toast.error).not.toHaveBeenCalled();
    expect(result.current.cancelRefusal).toBeNull();
  });
});

describe('deleting from the view', () => {
  it('deletes, says so and leaves the view', async () => {
    const { result, onDeleted } = setUp();

    let finished = false;
    await act(async () => {
      finished = await result.current.remove();
    });

    expect(deleted).toHaveBeenCalledWith({}, 'a1');
    expect(finished).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Deleted “Office chairs”');
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('published meanwhile: the dialog closes, the backend’s sentence is said, the auction is read again and the view stays', async () => {
    deleted.mockRejectedValue(FROZEN);
    const { result, invalidated, onDeleted } = setUp();

    let finished = false;
    await act(async () => {
      finished = await result.current.remove();
    });

    expect(finished).toBe(true);
    expect(toast.error).toHaveBeenCalledWith('Auction update not allowed at this stage');
    expect(onDeleted).not.toHaveBeenCalled();
    expect(invalidated).toHaveBeenCalledWith({ queryKey: auctionQueries.all });
  });

  it('anything else is said and the dialog stays for another try', async () => {
    deleted.mockRejectedValue(BROKEN);
    const { result, onDeleted } = setUp();

    let finished = true;
    await act(async () => {
      finished = await result.current.remove();
    });

    expect(finished).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Something broke');
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
