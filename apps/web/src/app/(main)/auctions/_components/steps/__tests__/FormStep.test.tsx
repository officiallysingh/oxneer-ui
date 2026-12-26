/**
 * The form step, on a form and answers shaped as the backend answers them. The calls are mocked
 * here; the step is filled against the backend itself in the journeys (`e2e/40-form.spec.ts`).
 */
import type { ReactNode } from 'react';
import {
  ApiProblem,
  getDefinitionRevision,
  getFile,
  getOwnStepForm,
  type Auction,
  type OwnParticipant,
} from '@oxneer/api';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import type { PropertyValues } from '@/lib/attributes/form-values';

import { checklistOf, entryOf } from '../../../_lib/step-checklist';
import { at, NOW, recordWith, TERMS } from '../../../_testing/auction-fixture';
import {
  ANSWERS,
  auctionWithForm,
  FORM_DEFINITION,
  FORM_REVISION,
  FORM_TYPE,
  formWith,
  PROFILE,
} from '../../../_testing/form-fixture';
import { formIdOf } from '../form-id';
import { FormStep } from '../FormStep';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getOwnStepForm: jest.fn(),
  getDefinitionRevision: jest.fn(),
  getFile: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));
jest.mock('../../../_hooks/useReader', () => ({
  useReader: () => ({ reader: 'bela', isKnown: true }),
}));

const readForm = jest.mocked(getOwnStepForm);
const readDefinition = jest.mocked(getDefinitionRevision);
const readFile = jest.mocked(getFile);

const onDraft = jest.fn();
const onSubmit = jest.fn();

const TO_DO = recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'PENDING' });

interface Shown {
  auction?: Auction;
  record?: OwnParticipant | null;
  draft?: PropertyValues;
  isSending?: boolean;
  problem?: unknown;
  now?: number;
}

function show({
  auction = auctionWithForm(),
  record = TO_DO,
  draft,
  isSending = false,
  problem = null,
  now = NOW,
}: Shown = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const entry = entryOf(checklistOf(auction, record, now), PROFILE)!;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  );
  return render(
    <FormStep
      auctionId="a1"
      entry={entry}
      draft={draft}
      onDraft={onDraft}
      onSubmit={onSubmit}
      isSending={isSending}
      problem={problem}
    />,
    { wrapper },
  );
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);
const form = () => document.getElementById(formIdOf(PROFILE)) as HTMLFormElement;
const field = (label: string | RegExp) => screen.findByLabelText(label);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, advanceTimers: true });
  readForm.mockReset().mockResolvedValue(formWith());
  readDefinition.mockReset().mockResolvedValue(FORM_DEFINITION);
  readFile.mockReset();
  onDraft.mockReset();
  onSubmit.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('reading the form', () => {
  test('while it is read a skeleton stands in', () => {
    readForm.mockReturnValue(new Promise(() => {}));

    show();

    expect(slot('attr-form-skeleton')).toBeInTheDocument();
  });

  test('someone who takes part reads their own step, and the fields at the revision it names', async () => {
    readForm.mockResolvedValue({ ...formWith(), revision: 5 });

    show();

    await field(/Occupation/);
    expect(readForm).toHaveBeenCalledWith({}, 'a1', PROFILE);
    // The answers name the revision they were given with, which may be older than the step's.
    expect(readDefinition).toHaveBeenCalledWith({}, FORM_TYPE, 5);
  });

  test('someone who only reads the step reads the fields alone, by the revision the step names', async () => {
    show({ record: null });

    await waitFor(() => expect(slot('step-form-asked')).toBeInTheDocument());
    expect(readDefinition).toHaveBeenCalledWith({}, FORM_TYPE, FORM_REVISION);
    expect(readForm).not.toHaveBeenCalled();
  });

  test('a form that cannot be read says so, and is read again on request', async () => {
    readForm.mockRejectedValueOnce(
      new ApiProblem({ status: 0, code: 'network-error', title: 'x', detail: 'unreachable' }),
    );

    show();

    const problem = await screen.findByRole('alert');
    expect(problem).toHaveTextContent('The form could not be read.');
    fireEvent.click(within(problem).getByRole('button', { name: 'Try again' }));

    await field(/Occupation/);
    expect(readForm).toHaveBeenCalledTimes(2);
  });

  test('fields that cannot be read say the same', async () => {
    readDefinition.mockRejectedValue(
      new ApiProblem({
        status: 404,
        code: 'managed-type-revision-not-found',
        title: 'x',
        detail: 'No such revision',
      }),
    );

    show();

    expect(await screen.findByRole('alert')).toHaveTextContent('The form could not be read.');
  });
});

describe('someone who does not take part yet', () => {
  test('reads what the form asks, with what is required, and has nothing to fill', async () => {
    show({ record: null });

    await waitFor(() => expect(slot('step-form-asked')).toBeInTheDocument());
    const asked = within(slot('step-form-asked') as HTMLElement)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(asked).toEqual([
      'Occupation (required)',
      'Sector',
      'Company',
      'Brands',
      'Trade licence',
    ]);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(form()).toBeNull();
  });
});

describe('a form that asks nothing', () => {
  test('shows nothing to someone who only reads', async () => {
    readDefinition.mockResolvedValue({ ...FORM_DEFINITION, properties: [] });

    const { container } = show({ record: null });

    await waitFor(() => expect(readDefinition).toHaveBeenCalled());
    await waitFor(() => expect(slot('attr-form-skeleton')).not.toBeInTheDocument());
    expect(slot('step-form-asked')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('filling the form', () => {
  test('before the first answer the fields are empty', async () => {
    show();

    expect(await field(/Occupation/)).toHaveValue('');
    expect(await field(/Company name/)).toHaveValue('');
    expect(slot('step-change-waits')).not.toBeInTheDocument();
  });

  test('the answers given so far fill the form, inside a group and a list too', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));

    show({ record: recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' }) });

    expect(await field(/Occupation/)).toHaveValue('Trader');
    expect(await field(/Company name/)).toHaveValue('Acme');
    expect(await field(/Employees/)).toHaveValue(40);
    expect(screen.getByDisplayValue('Bolt')).toBeInTheDocument();
  });

  test('what is typed is kept above the form, whole', async () => {
    show();

    fireEvent.change(await field(/Occupation/), { target: { value: 'Trader' } });

    expect(onDraft).toHaveBeenLastCalledWith({ occupation: 'Trader' });
  });

  test('what was typed and not sent stands in the form, before the answers of earlier', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));

    show({ draft: { ...ANSWERS, occupation: 'Dealer' } });

    expect(await field(/Occupation/)).toHaveValue('Dealer');
  });

  test('sending gives the answers as the backend takes them: the empty left out, the list always', async () => {
    show({ draft: { occupation: 'Trader', sector: '', company: { name: 'Acme', size: '' } } });
    await field(/Occupation/);

    const wentOnToTheBrowser = fireEvent.submit(form());

    expect(onSubmit).toHaveBeenCalledWith({
      occupation: 'Trader',
      company: { name: 'Acme' },
      brands: [],
    });
    // The page sends the answers itself: the browser must not load the form's address.
    expect(wentOnToTheBrowser).toBe(false);
  });

  test('a form with no answer at all is not sent, and says so until something is typed', async () => {
    show();
    await field(/Occupation/);

    fireEvent.submit(form());

    expect(onSubmit).not.toHaveBeenCalled();
    // Said aloud too: the button that was pressed stands in the dialog's foot, away from here.
    expect(screen.getByRole('alert')).toHaveTextContent('Answer the form before you send it.');

    fireEvent.change(await field(/Occupation/), { target: { value: 'T' } });

    expect(screen.queryByText('Answer the form before you send it.')).not.toBeInTheDocument();
  });

  test('the reason nothing was sent is brought into view: the button is in the dialog’s foot', async () => {
    const scrolled = jest.fn();
    Element.prototype.scrollIntoView = scrolled;
    show();
    await field(/Occupation/);

    fireEvent.submit(form());

    expect(scrolled.mock.contexts[0]).toBe(slot('step-form-unanswered-problem'));
  });

  test('the browser checks nothing itself: the backend judges the answers', async () => {
    show();
    await field(/Occupation/);

    expect(form()).toHaveAttribute('novalidate');
  });

  test('while the step is being sent the fields cannot be changed', async () => {
    show({ isSending: true });

    expect(await field(/Occupation/)).toBeDisabled();
  });
});

describe('what the backend refuses', () => {
  const refusal = new ApiProblem({
    status: 400,
    code: 'validation-exception',
    title: 'Bad Request',
    detail: 'Some details are missing or invalid: check the highlighted fields',
    violations: [
      { field: 'occupation', message: 'Enter your occupation' },
      { field: 'company.name', message: 'Enter the company name' },
    ],
  });

  test('is said at its field, inside a group too, and the first refused field gets the cursor', async () => {
    show({ problem: refusal });

    const occupation = await field(/Occupation/);
    expect(occupation).toHaveAttribute('aria-invalid', 'true');
    expect(occupation).toHaveAccessibleDescription(/Enter your occupation/);
    expect(await field(/Company name/)).toHaveAccessibleDescription(/Enter the company name/);
    await waitFor(() => expect(occupation).toHaveFocus());
  });

  test('a refusal that names no field marks none', async () => {
    show({
      problem: new ApiProblem({
        status: 409,
        code: 'workflow-step-deadline-passed',
        title: 'Conflict',
        detail: 'The deadline has passed',
      }),
    });

    expect(await field(/Occupation/)).not.toHaveAttribute('aria-invalid', 'true');
  });
});

describe('a change that goes back to the auctioneer', () => {
  const approved = recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'COMPLETED' });

  test('a completed form the auctioneer approved says so before it is changed', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));

    show({ record: approved });

    await field(/Occupation/);
    expect(slot('step-change-waits')).toHaveTextContent(
      'Your change goes back to the auctioneer for confirmation, and the step counts again only once they confirm it.',
    );
  });

  test('a form nobody approves is changed without a word', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));

    show({ auction: auctionWithForm({ manualApproval: false }), record: approved });

    await field(/Occupation/);
    expect(slot('step-change-waits')).not.toBeInTheDocument();
  });
});

describe('a step that is closed', () => {
  const afterTheDeadline = {
    auction: auctionWithForm({ deadline: 'PT30M' }),
    now: Date.parse(at(1.6)),
  };

  test('shows the answers that were given, to read', async () => {
    readForm.mockResolvedValue(formWith(ANSWERS));

    show({
      ...afterTheDeadline,
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' }),
    });

    const answers = (await waitFor(() => {
      const shown = slot('step-form-answers');
      expect(shown).toBeInTheDocument();
      return shown;
    })) as HTMLElement;
    expect(answers).toHaveTextContent('Your answers');
    expect(answers).toHaveTextContent('Trader');
    expect(answers).toHaveTextContent('Acme');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(form()).toBeNull();
  });

  test('with nothing answered it says so', async () => {
    show(afterTheDeadline);

    await waitFor(() =>
      expect(slot('step-form-unanswered')).toHaveTextContent('You gave no answers to this form.'),
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('a file the form asks for', () => {
  test('of a closed step is still read at the step’s own address', async () => {
    readForm.mockResolvedValue(formWith({ ...ANSWERS, licence: 'file-1' }));
    readFile.mockResolvedValue({
      id: 'file-1',
      fileName: 'licence.pdf',
      mediaType: 'application/pdf',
      type: 'DOCUMENT',
    });

    show({
      auction: auctionWithForm({ deadline: 'PT30M' }),
      now: Date.parse(at(1.6)),
      record: recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' }),
    });

    const link = await screen.findByRole('link', { name: 'Download licence.pdf' });
    const place = '/api/v1/auctions/a1/participants/me/workflow/step-profile/blobs';
    expect(link).toHaveAttribute('href', `http://backend.test${place}/file-1/download`);
  });

  test('is read at the step’s own address', async () => {
    readForm.mockResolvedValue(formWith({ ...ANSWERS, licence: 'file-1' }));
    readFile.mockResolvedValue({
      id: 'file-1',
      fileName: 'licence.pdf',
      mediaType: 'application/pdf',
      type: 'DOCUMENT',
    });

    show({ record: recordWith('NA', { [TERMS]: 'COMPLETED', [PROFILE]: 'SUBMITTED' }) });

    const link = await screen.findByRole('link', { name: 'Download licence.pdf' });
    const place = '/api/v1/auctions/a1/participants/me/workflow/step-profile/blobs';
    expect(readFile).toHaveBeenCalledWith({}, { address: place }, 'file-1');
    expect(link).toHaveAttribute('href', `http://backend.test${place}/file-1/download`);
  });
});
