import type { ReactNode } from 'react';
import {
  ApiProblem,
  filesOfAuction,
  getDefinitionRevision,
  getOwnPaymentDue,
  getOwnStepForm,
  listBanks,
  listOwnBankAccounts,
  type Auction,
  type OwnParticipant,
} from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

import {
  BANKS,
  CURRENT,
  prepareJsdomForMenus,
  SAVINGS,
} from '@/components/common/bank/testing/bank-testing';
import type { PropertyValues } from '@/lib/attributes/form-values';

import type { AuctionFilesRead } from '../../../_hooks/useAuctionFiles';
import { checklistOf, entryOf, nextToDo } from '../../../_lib/step-checklist';
import {
  at,
  auctionWith,
  DEPOSIT,
  NOW,
  PRICE,
  recordWith,
  TERMS,
} from '../../../_testing/auction-fixture';
import {
  ANSWERS,
  auctionWithForm,
  FORM_DEFINITION,
  formWith,
  PROFILE,
} from '../../../_testing/form-fixture';
import {
  auctionWithPayments,
  ONLINE,
  ONLINE_DUE,
  WINNING,
} from '../../../_testing/payment-fixture';
import { StepDialog } from '../StepDialog';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getOwnStepForm: jest.fn(),
  getOwnPaymentDue: jest.fn(),
  getDefinitionRevision: jest.fn(),
  listOwnBankAccounts: jest.fn(),
  listBanks: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));
jest.mock('../../../_hooks/useReader', () => ({
  useReader: () => ({ reader: 'bela', isKnown: true }),
}));

const readForm = jest.mocked(getOwnStepForm);
const readDue = jest.mocked(getOwnPaymentDue);
const readDefinition = jest.mocked(getDefinitionRevision);
const readAccounts = jest.mocked(listOwnBankAccounts);
const readBanks = jest.mocked(listBanks);

const onSend = jest.fn();
const onOpenStep = jest.fn();
const onClose = jest.fn();
const onDraft = jest.fn();

const TERMS_FILE = {
  id: 'file-terms',
  fileName: 'Auction terms.pdf',
  mediaType: 'application/pdf',
  type: 'DOCUMENT',
  classifier: 'WORKFLOW_FILE',
  partId: TERMS,
} as const;

function filesWith(documents: AuctionFilesRead['files']['documents'] = []): AuctionFilesRead {
  return {
    place: filesOfAuction('a1'),
    files: { pictures: [], videos: [], documents },
    isLoading: false,
    problem: null,
    readAgain: jest.fn(),
  };
}

/** The fixture's auction with its terms written, given as a document, or both. */
function auctionWithTerms(terms: Record<string, unknown>, rest = {}): Auction {
  const auction = auctionWith(rest);
  const workflow = auction.workflow!.map((step) =>
    step.id === TERMS ? { ...step, ...terms } : step,
  );
  return { ...auction, workflow } as Auction;
}

const WRITTEN = { tncText: '<h2>Rules</h2><p>Pay <strong>on time</strong>.</p>', tncBlobId: null };
const TAKES_PART = recordWith('NA', { [TERMS]: 'PENDING', [DEPOSIT]: 'PENDING' });
const ACCEPTED = recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'PENDING' });

interface Shown {
  auction?: Auction;
  record?: OwnParticipant | null;
  stepId?: string | null;
  files?: AuctionFilesRead;
  isSending?: boolean;
  problem?: unknown;
  drafts?: Record<string, PropertyValues>;
  now?: number;
}

function show({
  auction = auctionWithTerms(WRITTEN),
  record = TAKES_PART,
  stepId = TERMS,
  files = filesWith(),
  isSending = false,
  problem = null,
  drafts = {},
  now = NOW,
}: Shown = {}) {
  const checklist = checklistOf(auction, record, now);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  );
  return render(
    <StepDialog
      auction={auction}
      checklist={checklist}
      entry={entryOf(checklist, stepId)}
      record={record}
      files={files}
      work={{
        openStepId: stepId,
        open: onOpenStep,
        close: onClose,
        send: onSend,
        isSending,
        problem,
        drafts,
        setDraft: onDraft,
      }}
    />,
    { wrapper },
  );
}

const dialog = () => screen.getByRole('dialog');
const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, advanceTimers: true });
  onSend.mockReset();
  onOpenStep.mockReset();
  onClose.mockReset();
  onDraft.mockReset();
  readForm.mockReset().mockResolvedValue(formWith());
  readDue.mockReset().mockResolvedValue(ONLINE_DUE);
  readDefinition.mockReset().mockResolvedValue(FORM_DEFINITION);
  readAccounts.mockReset().mockResolvedValue([SAVINGS, CURRENT]);
  readBanks.mockReset().mockResolvedValue(BANKS);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the step dialog', () => {
  test('is closed while no step is open', () => {
    show({ stepId: null });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('names the step, its kind, whether it is required, how far the person is and until when', () => {
    show({ stepId: DEPOSIT });

    expect(dialog()).toHaveAccessibleName('Security deposit');
    expect(dialog()).toHaveTextContent('Payment · Required');
    expect(dialog()).toHaveTextContent('To do');
    expect(within(dialog()).getByText(/^Due/)).toHaveAttribute('data-slot', 'step-due');
  });

  test('someone who only reads the steps reads no state, and that the step waits for them to take part', () => {
    show({ record: null });

    expect(dialog()).not.toHaveTextContent('To do');
    expect(slot('step-closed')).toHaveTextContent(
      'You can do this step once you take part in the auction.',
    );
  });

  test('a rejected step says why the auctioneer sent it back', () => {
    const offline = auctionWith();
    show({
      auction: offline,
      stepId: DEPOSIT,
      record: recordWith(
        'NA',
        { [TERMS]: 'COMPLETED', [DEPOSIT]: 'REJECTED' },
        { [DEPOSIT]: 'The receipt cannot be read' },
      ),
    });

    expect(slot('step-rejection')).toHaveTextContent(
      'The auctioneer sent this step back: The receipt cannot be read',
    );
  });

  test('a step past its deadline says when it passed', () => {
    show({
      now: Date.parse(at(1.6)),
      auction: auctionWithTerms({ ...WRITTEN, deadline: 'PT30M' }),
    });

    expect(slot('step-closed')).toHaveTextContent('The deadline for this step passed at');
  });

  test('a step for the winner says so to everyone else', () => {
    show({ stepId: PRICE });

    expect(slot('step-closed')).toHaveTextContent('This step is for the winner of the auction.');
  });

  test('a refusal of the backend is said in its sentence, in the dialog', () => {
    show({
      problem: new ApiProblem({
        status: 409,
        code: 'workflow-step-deadline-passed',
        title: 'Conflict',
        detail: 'The deadline of Terms and Conditions has passed',
      }),
    });

    expect(within(dialog()).getByRole('alert')).toHaveTextContent(
      'The deadline of Terms and Conditions has passed',
    );
  });

  test('a failure that is no answer of the backend is said too', () => {
    show({ problem: new Error('boom') });

    expect(within(dialog()).getByRole('alert')).toHaveTextContent(
      'Something went wrong. Try again.',
    );
  });

  test('a problem the app takes care of itself is not said twice', () => {
    show({
      problem: new ApiProblem({
        status: 401,
        code: 'unauthorized',
        title: 'Unauthorized',
        detail: 'You were signed in elsewhere',
      }),
    });

    expect(within(dialog()).queryByRole('alert')).not.toBeInTheDocument();
  });

  test('a step the auctioneer entered for the person carries the mark the backend asks for', () => {
    const entered = {
      ...ACCEPTED,
      stepProgress: ACCEPTED.stepProgress!.map((progress) =>
        progress.stepId === DEPOSIT
          ? { ...progress, state: { COMPLETED: 'Completed' }, doneOnBehalfAt: at(-1) }
          : progress,
      ),
    } as OwnParticipant;
    show({ record: entered, stepId: DEPOSIT });

    expect(slot('step-done-for-you')).toHaveTextContent('Entered by the auctioneer on');
  });

  test('without a refusal there is no alert', () => {
    show();

    expect(within(dialog()).queryByRole('alert')).not.toBeInTheDocument();
  });

  test('"Close" closes it', () => {
    show();

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a payment is read in the dialog: what it is made of and what is due', async () => {
    const paying = recordWith('NA', { [TERMS]: 'COMPLETED', [ONLINE]: 'PENDING' });

    show({ auction: auctionWithPayments(), record: paying, stepId: ONLINE });

    expect(await screen.findByRole('list', { name: 'What this payment is made of' })).toBeVisible();
    expect(readDue).toHaveBeenCalledWith(expect.anything(), 'a1', ONLINE);
    expect(slot('payment-total')).toHaveTextContent('₹818.00');
    expect(slot('step-not-here')).not.toBeInTheDocument();
    // Nothing is sent from a payment step here: paying comes with its own screen.
    expect(
      within(dialog()).queryByRole('button', { name: /Send|Pay|Save/ }),
    ).not.toBeInTheDocument();
  });

  test('the winner’s payment after the auction is a payment too', () => {
    show({ auction: auctionWithPayments(), record: null, stepId: WINNING });

    expect(slot('payment-step')).toHaveTextContent('100% of the winning price');
  });

  test('a kind the page does not know says so', () => {
    const auction = auctionWithTerms(WRITTEN);
    const workflow = auction.workflow!.map((step) =>
      step.id === DEPOSIT ? { ...step, type: { KYC_STEP: 'KYC' } } : step,
    );

    show({ auction: { ...auction, workflow } as unknown as Auction, stepId: DEPOSIT });

    expect(slot('step-not-here')).toBeInTheDocument();
  });
});

describe('how far the step is, for someone who does not see the screen', () => {
  test('is a status: a screen reader says it when sending the step changes it', () => {
    const { rerender } = show();
    expect(within(dialog()).getByRole('status')).toHaveTextContent('To do');
    rerender(<></>);
    show({ record: ACCEPTED });

    expect(within(dialog()).getByRole('status')).toHaveTextContent('Done');
  });
});

describe('where the dialog leads on', () => {
  test('nowhere while a step is being sent: its answer is said in this dialog', () => {
    show({ record: ACCEPTED, isSending: true });

    expect(within(dialog()).getByRole('button', { name: 'Back to the auction' })).toBeDisabled();
    expect(within(dialog()).getByRole('button', { name: /^Next:/ })).toBeDisabled();
  });

  test('a step that is still to do leads nowhere: it is the one to do', () => {
    show();

    expect(within(dialog()).queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument();
  });

  test('a step with work of its own leads nowhere, though another comes first', () => {
    // Optional terms, a mandatory deposit: the list leads to the deposit.
    const auction = auctionWithTerms({ ...WRITTEN, mandatory: false });
    expect(nextToDo(checklistOf(auction, TAKES_PART, NOW))?.step.id).toBe(DEPOSIT);

    show({ auction });

    expect(screen.getByRole('button', { name: 'I accept' })).toBeInTheDocument();
    expect(within(dialog()).queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument();
  });

  test('a step that is done leads to the next one to do', () => {
    show({ record: ACCEPTED });

    fireEvent.click(within(dialog()).getByRole('button', { name: 'Next: Security deposit' }));

    expect(onOpenStep).toHaveBeenCalledWith(DEPOSIT);
  });

  test('with nothing left to do it leads nowhere', () => {
    show({ record: recordWith('NA', { [TERMS]: 'COMPLETED', [DEPOSIT]: 'COMPLETED' }) });

    expect(within(dialog()).queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument();
  });

  test('someone who only reads is led nowhere', () => {
    show({ record: null });

    expect(within(dialog()).queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument();
  });
});

describe('the terms step', () => {
  test('shows the terms as they were written, and one button to accept them', () => {
    show();

    const terms = screen.getByRole('region', { name: 'The terms' });
    expect(within(terms).getByRole('heading', { name: 'Rules' })).toBeInTheDocument();
    expect(within(terms).getByText('on time').tagName).toBe('STRONG');
    // It scrolls, so the keyboard reaches it.
    expect(terms).toHaveAttribute('tabindex', '0');
    expect(dialog()).toHaveTextContent('An acceptance cannot be taken back.');
    expect(slot('terms-document')).not.toBeInTheDocument();
  });

  test('accepting sends the step with nothing but its id and kind, as a first send', () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'I accept' }));

    expect(onSend).toHaveBeenCalledWith({ id: TERMS, type: 'TNC_FORM_STEP' }, 'COMPLETE');
  });

  test('while it is being sent the button says so and cannot be pressed again', () => {
    show({ isSending: true });

    const button = screen.getByRole('button', { name: 'Accepting…' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onSend).not.toHaveBeenCalled();
  });

  test('what was written to run in the reader’s browser is not shown as HTML', () => {
    show({
      auction: auctionWithTerms({
        tncText:
          '<p onclick="x()">Read</p><script>window.pwned = 1</script><img src=x onerror="x()">',
      }),
    });

    const terms = screen.getByRole('region', { name: 'The terms' });
    expect(terms.querySelector('script, img, [onclick], [onerror]')).toBeNull();
    expect(terms).toHaveTextContent('Read');
  });

  test('terms given as a document are downloaded from the auction’s files, by the file’s name', () => {
    const another = { ...TERMS_FILE, id: 'file-other', fileName: 'Catalogue.pdf' };
    show({
      auction: auctionWithTerms({ tncText: null, tncBlobId: 'file-terms' }),
      files: filesWith([another, TERMS_FILE]),
    });

    expect(screen.queryByRole('region', { name: 'The terms' })).not.toBeInTheDocument();
    expect(slot('terms-document')).toHaveTextContent(
      'The terms are in a document. Download and read it before you accept.',
    );
    const link = screen.getByRole('link', { name: 'Download Auction terms.pdf' });
    expect(link).toHaveAttribute(
      'href',
      'http://backend.test/api/v1/auctions/a1/blobs/file-terms/download',
    );
    expect(link).toHaveAttribute('download', 'Auction terms.pdf');
    expect(screen.getByRole('button', { name: 'I accept' })).toBeEnabled();
  });

  test('the document can be downloaded before the auction’s files are read', () => {
    show({ auction: auctionWithTerms({ tncText: '<p></p>', tncBlobId: 'file-terms' }) });

    expect(screen.getByRole('link', { name: 'Download the terms' })).toHaveAttribute(
      'href',
      'http://backend.test/api/v1/auctions/a1/blobs/file-terms/download',
    );
    // An emptied editor wrote nothing: the terms are in the document alone.
    expect(screen.queryByRole('region', { name: 'The terms' })).not.toBeInTheDocument();
    expect(slot('terms-document')).toHaveTextContent('The terms are in a document.');
  });

  test('terms written and given as a document show both', () => {
    show({
      auction: auctionWithTerms({ tncText: 'Pay on time.', tncBlobId: 'file-terms' }),
      files: filesWith([TERMS_FILE]),
    });

    expect(screen.getByRole('region', { name: 'The terms' })).toHaveTextContent('Pay on time.');
    expect(slot('terms-document')).toHaveTextContent('The terms as a document.');
  });

  test('accepted terms say when, and offer nothing more', () => {
    const accepted = {
      ...ACCEPTED,
      stepProgress: ACCEPTED.stepProgress!.map((progress) =>
        progress.stepId === TERMS ? { ...progress, updatedAt: at(-1) } : progress,
      ),
    } as OwnParticipant;
    show({ record: accepted });

    expect(slot('terms-accepted')).toHaveTextContent(
      /^You accepted these terms on .+\. An acceptance stays as it is\.$/,
    );
    expect(slot('terms-accepted')?.querySelector('time')).toHaveAttribute('datetime', at(-1));
    expect(screen.queryByRole('button', { name: 'I accept' })).not.toBeInTheDocument();
    expect(dialog()).toHaveTextContent('Done');
    // The row's sentence for a closed step is not repeated: the acceptance says it.
    expect(slot('step-closed')).not.toBeInTheDocument();
  });

  test('accepted terms whose time the record does not name still say that they are accepted', () => {
    show({ record: ACCEPTED });

    expect(slot('terms-accepted')).toHaveTextContent(
      'You accepted these terms. An acceptance stays as it is.',
    );
  });

  test('someone who only reads the terms reads them, with nothing to accept', () => {
    show({ record: null });

    expect(screen.getByRole('region', { name: 'The terms' })).toHaveTextContent('Pay on time.');
    expect(screen.queryByRole('button', { name: 'I accept' })).not.toBeInTheDocument();
    expect(slot('terms-accepted')).not.toBeInTheDocument();
    expect(dialog()).not.toHaveTextContent('By accepting');
  });

  test('past the deadline the terms can be read and no longer accepted', () => {
    show({
      now: Date.parse(at(1.6)),
      auction: auctionWithTerms({ ...WRITTEN, deadline: 'PT30M' }),
    });

    expect(screen.getByRole('region', { name: 'The terms' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'I accept' })).not.toBeInTheDocument();
  });
});

describe('a form step', () => {
  const formOf = (state: 'PENDING' | 'REJECTED' | 'SUBMITTED' | 'COMPLETED') =>
    recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: state });
  const showForm = (shown: Shown = {}) =>
    show({ auction: auctionWithForm(), stepId: PROFILE, record: formOf('PENDING'), ...shown });
  const sendButton = (name: string) => within(dialog()).findByRole('button', { name });

  test('is sent from the dialog’s foot: the answers with the step’s id and kind, as a first send', async () => {
    showForm({ drafts: { [PROFILE]: ANSWERS } });
    await screen.findByLabelText(/Occupation/);

    fireEvent.click(await sendButton('Send'));

    expect(onSend).toHaveBeenCalledWith(
      { id: PROFILE, type: 'PARTICIPATION_FORM_STEP', answers: ANSWERS },
      'COMPLETE',
    );
  });

  test('no send button while the form is on its way: there is nothing to send yet', async () => {
    let answerForm: (form: ReturnType<typeof formWith>) => void = () => {};
    readForm.mockReturnValue(new Promise((resolve) => (answerForm = resolve)));
    showForm();

    expect(within(dialog()).queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();

    await act(async () => answerForm(formWith()));
    expect(await sendButton('Send')).toBeEnabled();
  });

  test('no send button beside a form that could not be read', async () => {
    readForm.mockRejectedValue(new Error('unreachable'));
    showForm();

    expect(await within(dialog()).findByText('The form could not be read.')).toBeInTheDocument();
    expect(within(dialog()).queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();
  });

  test('a custom form is sent as its own kind', async () => {
    const custom = auctionWithForm({ type: { FORM_STEP: 'Form Step' }, manualApproval: undefined });
    showForm({ auction: custom, drafts: { [PROFILE]: ANSWERS } });
    await screen.findByLabelText(/Occupation/);

    fireEvent.click(await sendButton('Send'));

    expect(onSend).toHaveBeenCalledWith(
      { id: PROFILE, type: 'FORM_STEP', answers: ANSWERS },
      'COMPLETE',
    );
  });

  test('what is typed goes to the draft of this step', async () => {
    showForm();

    fireEvent.change(await screen.findByLabelText(/Occupation/), { target: { value: 'Trader' } });

    expect(onDraft).toHaveBeenLastCalledWith(PROFILE, { occupation: 'Trader' });
  });

  test('a rejected form is sent again, still as a first send', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));
    showForm({ record: formOf('REJECTED') });
    await screen.findByLabelText(/Occupation/);

    fireEvent.click(await sendButton('Send again'));

    expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ answers: ANSWERS }), 'COMPLETE');
  });

  test.each(['SUBMITTED', 'COMPLETED'] as const)(
    'a form that is %s is changed: "Save changes" sends what was changed',
    async (state) => {
      readForm.mockResolvedValue(formWith(ANSWERS));
      const changed = { ...ANSWERS, occupation: 'Dealer' };
      showForm({ record: formOf(state), drafts: { [PROFILE]: changed } });
      await screen.findByLabelText(/Occupation/);

      fireEvent.click(await sendButton('Save changes'));

      expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ answers: changed }), 'CHANGE');
    },
  );

  test('with nothing changed there is nothing to save: an approved form stays approved', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));
    showForm({ record: formOf('COMPLETED') });
    await screen.findByLabelText(/Occupation/);

    expect(await sendButton('Save changes')).toBeDisabled();
  });

  test('a change in another step does not make this one changed', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));
    showForm({ record: formOf('COMPLETED'), drafts: { 'step-other': { occupation: 'x' } } });
    await screen.findByLabelText(/Occupation/);

    expect(await sendButton('Save changes')).toBeDisabled();
  });

  test('a form that was never sent can be sent as it stands', async () => {
    showForm();
    await screen.findByLabelText(/Occupation/);

    expect(await sendButton('Send')).toBeEnabled();
  });

  describe('with another step still to do', () => {
    const custom = { id: 'step-company', name: 'About your company', order: 3, mandatory: true };
    const withTwoForms = () => {
      const auction = auctionWithForm();
      const profile = auction.workflow![1]!;
      return { ...auction, workflow: [...auction.workflow!, { ...profile, ...custom }] } as Auction;
    };
    const done = recordWith('NA', {
      [TERMS]: 'COMPLETED',
      [PROFILE]: 'COMPLETED',
      'step-company': 'PENDING',
    });
    const nextButton = () => within(dialog()).findByRole('button', { name: /^Next:/ });

    test('the dialog leads on while this form has nothing unsent', async () => {
      readForm.mockResolvedValue(formWith(ANSWERS));
      showForm({ auction: withTwoForms(), record: done });

      expect(await nextButton()).toHaveClass('bg-primary');
    });

    test('while it holds a change that is not saved, saving leads and going on comes second', async () => {
      readForm.mockResolvedValue(formWith(ANSWERS));
      showForm({ auction: withTwoForms(), record: done, drafts: { [PROFILE]: ANSWERS } });

      expect(await nextButton()).not.toHaveClass('bg-primary');
      expect(await sendButton('Save changes')).toHaveClass('bg-primary');
    });
  });

  test('while it is being sent the button says so and cannot be pressed', async () => {
    showForm({ isSending: true, drafts: { [PROFILE]: ANSWERS } });

    expect(await sendButton('Sending…')).toBeDisabled();
  });

  test('while a change is being saved the button says "Saving…"', async () => {
    showForm({ isSending: true, record: formOf('SUBMITTED'), drafts: { [PROFILE]: ANSWERS } });

    expect(await sendButton('Saving…')).toBeDisabled();
  });

  test('what the backend refuses of the answers is said at its field', async () => {
    showForm({
      problem: new ApiProblem({
        status: 400,
        code: 'validation-exception',
        title: 'Bad Request',
        detail: 'Some details are missing or invalid: check the highlighted fields',
        violations: [{ field: 'occupation', message: 'Enter your occupation' }],
      }),
    });

    const occupation = await screen.findByLabelText(/Occupation/);
    expect(occupation).toHaveAttribute('aria-invalid', 'true');
    expect(occupation).toHaveAccessibleDescription(/Enter your occupation/);
  });

  test('a closed form has no button to send it', async () => {
    showForm({ auction: auctionWithForm({ deadline: 'PT30M' }), now: Date.parse(at(1.6)) });

    await screen.findByText('You gave no answers to this form.');
    expect(within(dialog()).queryByRole('button', { name: /Send|Save/ })).not.toBeInTheDocument();
  });

  test('someone who only reads has none either', async () => {
    showForm({ record: null });

    await screen.findByText('This form asks for');
    expect(within(dialog()).queryByRole('button', { name: /Send|Save/ })).not.toBeInTheDocument();
  });
});

describe('what the step is for', () => {
  test('the auctioneer’s description of the step is shown', () => {
    show({ auction: auctionWithForm(), stepId: PROFILE, record: null });

    expect(slot('step-description')).toHaveTextContent('The auctioneer checks what you give here.');
  });

  test('a step without a description shows none', () => {
    show({ auction: auctionWithForm({ description: null }), stepId: PROFILE, record: null });

    expect(slot('step-description')).not.toBeInTheDocument();
  });
});

describe('a refusal that appears while the person looks elsewhere in a long step', () => {
  const scrolled = jest.fn();
  const refused = (violations: { field: string | null; message: string }[]) =>
    new ApiProblem({
      status: 400,
      code: 'validation-exception',
      title: 'x',
      detail: 'No.',
      violations,
    });

  beforeEach(() => {
    scrolled.mockReset();
    Element.prototype.scrollIntoView = scrolled;
  });

  test('is brought into view', () => {
    show({ problem: refused([]) });

    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.contexts[0]).toBe(slot('step-problem'));
  });

  test('one that names no field of the form is, too', () => {
    show({ problem: refused([{ field: null, message: 'must not be empty' }]) });

    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  test('one at a field leaves the view to the field, which takes the cursor', () => {
    show({ problem: refused([{ field: 'occupation', message: 'Enter your occupation' }]) });

    expect(slot('step-problem')).toBeInTheDocument();
    expect(scrolled).not.toHaveBeenCalled();
  });
});

describe('the bank details step', () => {
  const BANK = 'step-bank';
  const withBankStep = (part: Record<string, unknown> = {}) => {
    const auction = auctionWithForm();
    const bank = {
      id: BANK,
      name: 'Refund account',
      description: 'Where a deposit goes back to.',
      order: 2,
      mandatory: false,
      type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
      phase: { PRE_AUCTION: 'Pre Auction' },
      ...part,
    };
    return { ...auction, workflow: [auction.workflow![0]!, bank] } as unknown as Auction;
  };
  const bankOf = (state: 'PENDING' | 'COMPLETED', given = false) => ({
    ...recordWith('NA', { [TERMS]: 'COMPLETED', [BANK]: state }),
    bankDetail: given
      ? {
          id: CURRENT.id,
          bankName: 'ICICI Bank',
          ifscCode: 'ICIC0000733',
          accountNo: '601002007788',
        }
      : null,
  });
  const showBank = (shown: Shown = {}) =>
    show({ auction: withBankStep(), stepId: BANK, record: bankOf('PENDING'), ...shown });
  const sendButton = (name: string) => within(dialog()).findByRole('button', { name });
  const choice = (name: RegExp) => within(dialog()).findByRole('radio', { name });

  beforeAll(prepareJsdomForMenus);

  test('is sent from the dialog’s foot with the account’s id, as a first send', async () => {
    showBank();
    expect(await choice(/HDFC Bank •••• 3004/)).toBeChecked();

    fireEvent.click(await sendButton('Use this account'));

    expect(onSend).toHaveBeenCalledWith(
      { id: BANK, type: 'BANK_DETAIL_FORM_STEP', bankDetailId: SAVINGS.id },
      'COMPLETE',
    );
  });

  test('the account chosen goes to the draft of this step, and the draft is what is chosen', async () => {
    showBank({ drafts: { [BANK]: { bankDetailId: CURRENT.id } } });

    expect(await choice(/ICICI Bank •••• 7788/)).toBeChecked();
    fireEvent.click(await choice(/HDFC Bank •••• 3004/));

    expect(onDraft).toHaveBeenCalledWith(BANK, { bankDetailId: SAVINGS.id });
  });

  test('a draft that is no account’s id chooses nothing of its own', async () => {
    showBank({ drafts: { [BANK]: { bankDetailId: 7 } } });

    expect(await choice(/HDFC Bank •••• 3004/)).toBeChecked();
  });

  test('the account given before is the record’s, and saving waits for another to be chosen', async () => {
    showBank({ record: bankOf('COMPLETED', true) });

    expect(await choice(/ICICI Bank •••• 7788/)).toBeChecked();
    expect(slot('bank-given')).toHaveTextContent('This auction has ICICI Bank •••• 7788 from you.');
    expect(await sendButton('Save changes')).toBeDisabled();
  });

  test('another account chosen is saved as a change', async () => {
    showBank({
      record: bankOf('COMPLETED', true),
      drafts: { [BANK]: { bankDetailId: SAVINGS.id } },
    });
    await choice(/HDFC Bank •••• 3004/);

    fireEvent.click(await sendButton('Save changes'));

    expect(onSend).toHaveBeenCalledWith(
      { id: BANK, type: 'BANK_DETAIL_FORM_STEP', bankDetailId: SAVINGS.id },
      'CHANGE',
    );
  });

  test('without a bank account there is nothing to send: adding one is all the step offers', async () => {
    readAccounts.mockResolvedValue([]);
    showBank();

    await within(dialog()).findByRole('button', { name: 'Add a bank account' });
    expect(within(dialog()).queryByRole('button', { name: 'Use this account' })).toBeNull();
  });

  test('a closed step shows the account given and has no button to send it', () => {
    showBank({
      auction: withBankStep({ deadline: 'PT30M' }),
      record: bankOf('COMPLETED', true),
      now: Date.parse(at(1.6)),
    });

    expect(slot('bank-given')).toHaveTextContent('The account this auction has from you');
    expect(within(dialog()).queryByRole('button', { name: /Use this|Save/ })).toBeNull();
    expect(readAccounts).not.toHaveBeenCalled();
  });

  test('someone who only reads has nothing to choose or send', () => {
    showBank({ record: null });

    expect(slot('bank-step')).toHaveTextContent('Refunds of what you pay in this auction');
    expect(within(dialog()).queryByRole('radiogroup')).toBeNull();
    expect(within(dialog()).queryByRole('button', { name: /Use this|Save/ })).toBeNull();
    expect(readAccounts).not.toHaveBeenCalled();
  });
});
