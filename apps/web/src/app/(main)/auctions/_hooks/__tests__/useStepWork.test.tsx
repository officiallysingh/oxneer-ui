import type { ReactNode } from 'react';
import { ApiProblem, changeOwnStep, completeOwnStep, type OwnParticipant } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { publicAuctionQueries } from '../publicAuctionQueries';
import { useStepWork } from '../useStepWork';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  completeOwnStep: jest.fn(),
  changeOwnStep: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
// Who reads the page: the hook asks, the tests say.
let reader: string | null;
jest.mock('../useReader', () => ({ useReader: () => ({ reader, isKnown: true }) }));

const sendComplete = jest.mocked(completeOwnStep);
const sendChange = jest.mocked(changeOwnStep);

const TERMS = { id: 'step-terms', type: 'TNC_FORM_STEP' } as const;
const REFUSED = new ApiProblem({
  status: 409,
  code: 'workflow-step-deadline-passed',
  title: 'Conflict',
  detail: 'The deadline of Terms has passed',
});

let client: QueryClient;
/** How often the page's reads were told to run again. */
let readsAgain: jest.SpyInstance;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** The person's record with one step, which has changed hands as often as `transitions` says. */
function recordWith(stepId: string, transitions: number): OwnParticipant {
  const history = Array.from({ length: transitions }, () => ({}));
  return { stepProgress: [{ stepId, history }] } as unknown as OwnParticipant;
}

const stepWork = () => renderHook(() => useStepWork('a1', null), { wrapper }).result;

beforeEach(() => {
  reader = 'asha';
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  readsAgain = jest.spyOn(client, 'invalidateQueries');
  sendComplete.mockReset();
  sendChange.mockReset();
});

describe('which step is open', () => {
  test('none at first; a step opens by its id, and closes', () => {
    const work = stepWork();
    expect(work.current.openStepId).toBeNull();

    act(() => work.current.open('step-terms'));
    expect(work.current.openStepId).toBe('step-terms');

    act(() => work.current.open('step-deposit'));
    expect(work.current.openStepId).toBe('step-deposit');

    act(() => work.current.close());
    expect(work.current.openStepId).toBeNull();
  });
});

describe('sending a step', () => {
  test('a step to complete is sent with POST, and the page reads again', async () => {
    sendComplete.mockResolvedValue(undefined);
    const work = stepWork();

    act(() => work.current.send(TERMS, 'COMPLETE'));

    await waitFor(() => expect(sendComplete).toHaveBeenCalledWith({}, 'a1', TERMS));
    await waitFor(() => expect(work.current.isSending).toBe(false));
    expect(sendChange).not.toHaveBeenCalled();
    expect(readsAgain).toHaveBeenCalledWith({ queryKey: publicAuctionQueries.all });
    expect(work.current.problem).toBeNull();
  });

  test('a step that was sent before is changed with PATCH', async () => {
    sendChange.mockResolvedValue(undefined);
    const work = stepWork();
    const answers = { id: 'step-form', type: 'FORM_STEP', answers: { company: 'Acme' } } as const;

    act(() => work.current.send(answers, 'CHANGE'));

    await waitFor(() => expect(sendChange).toHaveBeenCalledWith({}, 'a1', answers));
    expect(sendComplete).not.toHaveBeenCalled();
  });

  test('it is sending until the record has been read again', async () => {
    sendComplete.mockResolvedValue(undefined);
    let read: () => void = () => {};
    readsAgain.mockReturnValue(new Promise<void>((resolve) => (read = resolve)));
    const work = stepWork();

    act(() => work.current.send(TERMS, 'COMPLETE'));

    await waitFor(() => expect(readsAgain).toHaveBeenCalled());
    expect(work.current.isSending).toBe(true);
    await act(async () => read());
    await waitFor(() => expect(work.current.isSending).toBe(false));
  });

  test('a refusal is kept to be said, and the page reads again: the step moved on', async () => {
    sendComplete.mockRejectedValue(REFUSED);
    const work = stepWork();

    act(() => work.current.send(TERMS, 'COMPLETE'));

    await waitFor(() => expect(work.current.problem).toBe(REFUSED));
    expect(readsAgain).toHaveBeenCalledWith({ queryKey: publicAuctionQueries.all });
    expect(work.current.isSending).toBe(false);
  });

  test('the next send forgets the refusal', async () => {
    sendComplete.mockRejectedValueOnce(REFUSED).mockResolvedValue(undefined);
    const work = stepWork();
    act(() => work.current.send(TERMS, 'COMPLETE'));
    await waitFor(() => expect(work.current.problem).toBe(REFUSED));

    act(() => work.current.send(TERMS, 'COMPLETE'));

    await waitFor(() => expect(work.current.problem).toBeNull());
  });

  test.each([
    ['opening another step', (work: ReturnType<typeof stepWork>) => work.current.open('other')],
    ['closing the dialog', (work: ReturnType<typeof stepWork>) => work.current.close()],
  ])('%s forgets the refusal: it was said about that step', async (_what, move) => {
    sendComplete.mockRejectedValue(REFUSED);
    const work = stepWork();
    act(() => work.current.open('step-terms'));
    act(() => work.current.send(TERMS, 'COMPLETE'));
    await waitFor(() => expect(work.current.problem).toBe(REFUSED));

    act(() => move(work));

    await waitFor(() => expect(work.current.problem).toBeNull());
  });
});

describe('while a step is being sent', () => {
  test.each([
    ['closing the dialog', (work: ReturnType<typeof stepWork>) => work.current.close()],
    ['opening another step', (work: ReturnType<typeof stepWork>) => work.current.open('other')],
  ])('%s waits: the dialog stays on the step, and a refusal is said there', async (_what, move) => {
    let refuse: (problem: unknown) => void = () => {};
    sendComplete.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    const work = stepWork();
    act(() => work.current.open('step-terms'));
    act(() => work.current.send(TERMS, 'COMPLETE'));
    await waitFor(() => expect(work.current.isSending).toBe(true));

    act(() => move(work));

    expect(work.current.openStepId).toBe('step-terms');
    expect(work.current.isSending).toBe(true);
    await act(async () => refuse(REFUSED));
    await waitFor(() => expect(work.current.problem).toBe(REFUSED));
  });
});

describe('what is typed and not sent yet', () => {
  const FORM = { id: 'step-form', type: 'FORM_STEP', answers: { company: 'Acme' } } as const;

  test('is kept by its step, also while the dialog is closed or shows another step', () => {
    const work = stepWork();
    expect(work.current.drafts).toEqual({});

    act(() => work.current.open('step-form'));
    act(() => work.current.setDraft('step-form', { company: 'Ac' }));
    act(() => work.current.setDraft('step-other', { staff: 4 }));
    act(() => work.current.setDraft('step-form', { company: 'Acme' }));
    act(() => work.current.close());
    act(() => work.current.open('step-other'));

    expect(work.current.drafts).toEqual({
      'step-form': { company: 'Acme' },
      'step-other': { staff: 4 },
    });
  });

  test('goes once the step is sent and the record is read again; another step’s stays', async () => {
    sendComplete.mockResolvedValue(undefined);
    let read: () => void = () => {};
    readsAgain.mockReturnValue(new Promise<void>((resolve) => (read = resolve)));
    const work = stepWork();
    act(() => work.current.setDraft('step-form', { company: 'Acme' }));
    act(() => work.current.setDraft('step-other', { staff: 4 }));

    act(() => work.current.send(FORM, 'COMPLETE'));

    // Until the answers are read again the form still shows what was typed.
    await waitFor(() => expect(readsAgain).toHaveBeenCalled());
    expect(work.current.drafts['step-form']).toEqual({ company: 'Acme' });
    await act(async () => read());
    await waitFor(() => expect(work.current.drafts).toEqual({ 'step-other': { staff: 4 } }));
  });

  test('stays after a refusal: the person corrects what they typed', async () => {
    sendComplete.mockRejectedValue(REFUSED);
    const work = stepWork();
    act(() => work.current.setDraft('step-form', { company: 'Acme' }));

    act(() => work.current.send(FORM, 'COMPLETE'));

    await waitFor(() => expect(work.current.problem).toBe(REFUSED));
    expect(work.current.drafts).toEqual({ 'step-form': { company: 'Acme' } });
  });

  test('is not there for the next person who signs in while the page stays open', () => {
    const page = renderHook(() => useStepWork('a1', null), { wrapper });
    act(() => page.result.current.setDraft('step-form', { company: 'Acme' }));

    reader = 'bela';
    page.rerender();

    expect(page.result.current.drafts).toEqual({});
  });

  test('is not there once the step changed under it: the auctioneer did the step meanwhile', () => {
    let record = recordWith('step-form', 1);
    const page = renderHook(() => useStepWork('a1', record), { wrapper });
    act(() => page.result.current.setDraft('step-form', { company: 'Acme' }));
    act(() => page.result.current.setDraft('step-other', { staff: 4 }));
    expect(page.result.current.drafts['step-form']).toEqual({ company: 'Acme' });

    record = recordWith('step-form', 2);
    page.rerender();

    expect(page.result.current.drafts).toEqual({ 'step-other': { staff: 4 } });
  });
});
