import { ApiProblem, filesOfAuction, type Auction, type OwnParticipant } from '@oxneer/api';
import { fireEvent, render, screen, within } from '@testing-library/react';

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
import { StepDialog } from '../StepDialog';

jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const onSend = jest.fn();
const onOpenStep = jest.fn();
const onClose = jest.fn();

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
  now?: number;
}

function show({
  auction = auctionWithTerms(WRITTEN),
  record = TAKES_PART,
  stepId = TERMS,
  files = filesWith(),
  isSending = false,
  problem = null,
  now = NOW,
}: Shown = {}) {
  const checklist = checklistOf(auction, record, now);
  return render(
    <StepDialog
      auction={auction}
      checklist={checklist}
      entry={entryOf(checklist, stepId)}
      files={files}
      onSend={onSend}
      isSending={isSending}
      problem={problem}
      onOpenStep={onOpenStep}
      onClose={onClose}
    />,
  );
}

const dialog = () => screen.getByRole('dialog');
const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  onSend.mockReset();
  onOpenStep.mockReset();
  onClose.mockReset();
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

  test('a kind the page cannot do says so', () => {
    show({ stepId: DEPOSIT });

    expect(slot('step-not-here')).toBeInTheDocument();
  });
});

describe('where the dialog leads on', () => {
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
