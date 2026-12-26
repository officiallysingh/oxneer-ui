import {
  addPolicy,
  addStep as addStepCall,
  changePreAuctionRules,
  changeStep,
  deletePolicy,
  deleteStep,
  getAuction,
  getDefinitionRevision,
  getFile,
  getFormType,
  getSetupSummary,
  previewPolicy,
  previewStep,
  listFormTypeRevisions,
  listFormTypes,
  listPaymentModes,
  setPreAuctionRules,
  updatePolicy,
  uploadFile,
  type Auction,
} from '@oxneer/api';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, useAuctionSetup } from '../../../../_context';
import { ParticipationFormProvider } from '../../../../_context/ParticipationFormContext';
import type { FormTypeRevision } from '@oxneer/api';

import type { SelfSavingScreen } from '../../../../_hooks/useWizardFrame';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
  PLATFORM_DESCRIPTION,
  describedByItsValues,
  savedLineOf,
  summaryOf,
  stepDescribedByItsValues,
} from '../../../../testing/auction-testing';
import { Step4Participation } from '../Step4Participation';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  previewPolicy: jest.fn(),
  previewStep: jest.fn(),
  setPreAuctionRules: jest.fn(),
  changePreAuctionRules: jest.fn(),
  addPolicy: jest.fn(),
  updatePolicy: jest.fn(),
  deletePolicy: jest.fn(),
  addStep: jest.fn(),
  changeStep: jest.fn(),
  deleteStep: jest.fn(),
  uploadFile: jest.fn(),
  getFile: jest.fn(),
  listFormTypes: jest.fn(),
  listFormTypeRevisions: jest.fn(),
  getFormType: jest.fn(),
  getDefinitionRevision: jest.fn(),
  listPaymentModes: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
// The editor of the terms is the UI package's own rich text editor: here a plain field stands in
// for it, holding the same text. The journey on the real backend types into the real one.
jest.mock('@oxneer/ui', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual('@oxneer/ui'),
    RichTextEditor: (props: { value?: string; onChange: (value: string) => void }) =>
      createElement('textarea', {
        'aria-label': 'Terms',
        value: props.value ?? '',
        onChange: (event: { target: { value: string } }) => props.onChange(event.target.value),
      }),
  };
});

// The wizard around the screen: what it is told, and the footer's "Save & continue".
const wizard = {
  screens: new Map<number, SelfSavingScreen>(),
  unsaved: new Map<number, boolean>(),
};
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => ({
    holdEditorOpen: () => () => {},
    registerScreen: (step: number, screen: SelfSavingScreen | null) => {
      if (screen) wizard.screens.set(step, screen);
      else wizard.screens.delete(step);
    },
    setScreenUnsaved: (step: number, unsaved: boolean) => wizard.unsaved.set(step, unsaved),
  }),
}));

prepareJsdomForMenus();

const firstSave = jest.mocked(setPreAuctionRules);
const leadsChange = jest.mocked(changePreAuctionRules);
const minimumAdd = jest.mocked(addPolicy);
const minimumChange = jest.mocked(updatePolicy);
const minimumDelete = jest.mocked(deletePolicy);
const stepAdd = jest.mocked(addStepCall);
const stepChange = jest.mocked(changeStep);
const stepDelete = jest.mocked(deleteStep);
const upload = jest.mocked(uploadFile);

const NO_LEADS = { preAuction: [], postAuction: [] };
const DRAFT: Auction = {
  ...auctionIn('DRAFT'),
  id: 'a1',
  updateAllowed: true,
  settings: { timeZone: 'Asia/Kolkata', reminderLeads: NO_LEADS },
} as unknown as Auction;

// As the backend reads a set phase back (recorded: auction-with-pre-auction-rules-200.json).
const MINIMUM_POLICY = {
  id: 'min-1',
  type: { MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY: 'Minimum Participants Requirement Policy' },
  phase: { PARTICIPATION: 'Applies before the Auction starts' },
  count: 4,
  preStartValidationDuration: 'PT1H',
};
const TERMS_STEP = {
  id: 's1',
  type: { TNC_FORM_STEP: 'TnC Form Step' },
  name: 'Terms of sale',
  order: 1,
  phase: { PRE_AUCTION: 'Pre Auction' },
  mandatory: true,
  deadline: 'PT24H',
  tncText: '<p>Be fair.</p>',
  participantOnly: true,
};
const SET = {
  ...DRAFT,
  policies: [MINIMUM_POLICY],
  workflow: [TERMS_STEP],
  settings: { timeZone: 'Asia/Kolkata', reminderLeads: { preAuction: ['PT24H'], postAuction: [] } },
} as unknown as Auction;
const SET_WITHOUT_MINIMUM = { ...SET, policies: [] } as unknown as Auction;

// As `GET …/workflow/blobs/{id}` describes an uploaded document.
const TERMS_DOCUMENT = {
  id: 'f1',
  fileName: 'terms-of-sale.pdf',
  mediaType: 'application/pdf',
  type: 'DOCUMENT',
  size: '12KB',
  classifier: 'WORKFLOW_FILE',
} as const;
// As `GET …/managed-types/summaries?type=FORM` lists the forms (recorded: form-types-summaries-200.json).
const BIDDER_PROFILE = {
  id: 't1',
  name: 'Bidder profile',
  description: 'Who is bidding',
  type: 'FORM',
  latestRevision: 2,
} as const;
const SUPPLIER_DETAILS = {
  id: 't2',
  name: 'Supplier details',
  description: 'About the supplier',
  type: 'FORM',
  latestRevision: 1,
} as const;
const PROFILE_REVISIONS: FormTypeRevision[] = [
  { revision: 1, note: 'Says profession', changes: [] },
  {
    revision: 2,
    note: 'Asks for the company, no longer for the experience',
    changes: [
      { path: 'experience', type: 'REMOVED' },
      { path: 'company', type: 'ADDED' },
    ],
  },
];
const OCCUPATION = { name: 'occupation', label: 'Profession', dataType: { STRING: 'Text' } };
const EXPERIENCE = {
  name: 'experience',
  label: 'Years of experience',
  dataType: { INTEGER: 'Whole Number' },
};
const COMPANY = { name: 'company', label: 'Company', dataType: { STRING: 'Text' } };
const PROFILE_STEP = {
  id: 's4',
  type: { PARTICIPATION_FORM_STEP: 'Participation Form Step' },
  name: 'Bidder profile',
  description: 'Tell us who is bidding.',
  order: 1,
  phase: { PRE_AUCTION: 'Pre Auction' },
  mandatory: true,
  manualApproval: true,
  typeId: 't1',
  revision: 1,
  participantOnly: false,
};

// As `GET /payments/modes` lists them (recorded: payment-modes-200.json).
const PAYMENT_MODES = [
  { name: 'ONLINE', label: 'Online' },
  { name: 'OFFLINE', label: 'Offline' },
];
// As the backend reads a payment back: its heads not in the order they were sent
// (recorded: auction-with-payment-steps-200.json).
const PAYMENT_STEP = {
  id: 's6',
  type: { PRE_AUCTION_PAYMENT_STEP: 'Pre Auction Payment Step' },
  name: 'Earnest money deposit',
  description: 'Pay the deposit to take part.',
  order: 2,
  phase: { PRE_AUCTION: 'Pre Auction' },
  mandatory: true,
  deadline: 'PT24H',
  mode: { ONLINE: 'Online' },
  heads: [
    {
      name: 'GST',
      description: 'GST on the fee',
      type: { TAX: 'Tax' },
      basis: { PERCENTAGE_OF_HEAD: 'Percentage of Head' },
      value: 18,
      baseHead: 'Participation fee',
      refundTerms: null,
    },
    {
      name: 'Participation fee',
      description: 'For taking part',
      type: { FEE: 'Fee' },
      basis: { FIXED_AMOUNT: 'Fixed Amount' },
      value: 1000,
      baseHead: null,
      refundTerms: {
        noAward: { NON_REFUNDABLE: 'Non-refundable' },
        settlement: { NON_REFUNDABLE: 'Non-refundable' },
        unfulfilment: { NON_REFUNDABLE: 'Non-refundable' },
      },
    },
  ],
  participantOnly: false,
};

const termsPdf = () => new File(['%PDF'], 'terms-of-sale.pdf', { type: 'application/pdf' });

function Screen() {
  const setup = useAuctionSetup();
  return (
    <ParticipationFormProvider setup={setup}>
      <Step4Participation />
    </ParticipationFormProvider>
  );
}

function showScreen(auction: Auction = DRAFT) {
  const opened = { data: auction, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  jest.mocked(getSetupSummary).mockResolvedValue(summaryOf(auction));
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <Screen />
    </AuctionSetupProvider>,
  );
  const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
  return { user: userEvent.setup(), fileInput };
}

/** What the footer's "Save & continue" does: asks the screen to save itself. */
async function saveAndContinue(): Promise<boolean> {
  let saved = false;
  await act(async () => {
    saved = (await wizard.screens.get(4)?.save()) ?? false;
  });
  return saved;
}

const minimumSection = () => screen.getByRole('region', { name: 'Minimum participants' });
/** The platform's words for the rule being edited there, or null. */
const describedIn = (place: HTMLElement) =>
  within(place).queryByRole('status', { name: PLATFORM_DESCRIPTION });

const stepsSection = () => screen.getByRole('region', { name: 'Steps before the auction' });
const remindersSection = () => screen.getByRole('region', { name: 'Reminders' });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
/** Sets a length given in hours and minutes, in the group of that name. */
function setLength(name: string, hours: string, minutes = '0') {
  const group = screen.getByRole('group', { name });
  type(within(group).getByLabelText('Hours'), hours);
  type(within(group).getByLabelText('Minutes'), minutes);
}

async function addStep(user: ReturnType<typeof userEvent.setup>, kind: string) {
  await user.click(within(stepsSection()).getByRole('button', { name: 'Add a step' }));
  await user.click(await screen.findByRole('menuitem', { name: kind }));
  return screen.getByRole('group', { name: `New step: ${kind}` });
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(previewPolicy).mockImplementation(describedByItsValues);
  jest.mocked(previewStep).mockImplementation(stepDescribedByItsValues);
  wizard.screens.clear();
  wizard.unsaved.clear();
  firstSave.mockResolvedValue({ id: 'a1', etag: '"2"' });
  leadsChange.mockResolvedValue({ etag: '"2"' });
  minimumAdd.mockResolvedValue({ id: 'min-new', etag: '"2"' });
  minimumChange.mockResolvedValue({ etag: '"2"' });
  minimumDelete.mockResolvedValue({ etag: '"2"' });
  stepAdd.mockResolvedValue({ id: 's-new', etag: '"2"' });
  stepChange.mockResolvedValue({ etag: '"2"' });
  stepDelete.mockResolvedValue({ etag: '"2"' });
  upload.mockResolvedValue({ id: 'f1', etag: '"2"' });
  jest.mocked(getFile).mockResolvedValue(TERMS_DOCUMENT);
  jest.mocked(listPaymentModes).mockResolvedValue(PAYMENT_MODES);
  jest.mocked(listFormTypes).mockResolvedValue([BIDDER_PROFILE, SUPPLIER_DETAILS]);
  jest.mocked(listFormTypeRevisions).mockResolvedValue(PROFILE_REVISIONS);
  jest.mocked(getFormType).mockResolvedValue({ ...BIDDER_PROFILE, deleted: true });
  jest.mocked(getDefinitionRevision).mockImplementation(async (_api, typeId, revision) => ({
    typeId,
    revision,
    properties: revision === 2 ? [OCCUPATION, COMPANY] : [OCCUPATION, EXPERIENCE],
  }));
});

describe('a phase that is not set yet', () => {
  test('asks for nothing: no minimum, no step, no reminder, and a save sends nothing', async () => {
    showScreen();

    expect(await screen.findByRole('switch', { name: 'Minimum participants' })).not.toBeChecked();
    expect(
      within(stepsSection()).getByText('No steps: participants join directly.'),
    ).toBeInTheDocument();
    expect(within(remindersSection()).getByText('No reminders.')).toBeInTheDocument();

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('is saved whole by one call: the minimum, the steps and the reminder leads together', async () => {
    const { user } = showScreen();

    await user.click(await screen.findByRole('switch', { name: 'Minimum participants' }));
    type(within(minimumSection()).getByLabelText('At least'), '4');
    setLength('Check also before the start', '1');

    const terms = await addStep(user, 'Terms and conditions');
    type(within(terms).getByLabelText('Terms'), '<p>Be fair.</p>');
    setLength('Deadline', '24');
    await user.click(within(terms).getByRole('button', { name: 'Add step' }));
    expect(
      within(stepsSection()).getByText('Mandatory · due 24 hours before the start'),
    ).toBeInTheDocument();

    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));
    setLength('Reminder 1', '2');
    expect(wizard.unsaved.get(4)).toBe(true);

    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledTimes(1);
    expect(firstSave).toHaveBeenCalledWith(expect.anything(), 'a1', {
      policies: [
        {
          type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
          count: 4,
          preStartValidationDuration: 'PT1H',
        },
      ],
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and conditions',
          description: 'Read and accept the terms and conditions of this auction.',
          mandatory: true,
          deadline: 'PT24H',
          tncText: '<p>Be fair.</p>',
        },
      ],
      reminderLeads: ['PT2H'],
    });
    await waitFor(() => expect(wizard.unsaved.get(4)).toBe(false));
  });

  test('with a minimum of no participant says so at the field and sends nothing', async () => {
    const { user } = showScreen();
    await user.click(await screen.findByRole('switch', { name: 'Minimum participants' }));
    type(within(minimumSection()).getByLabelText('At least'), '0');

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(minimumSection()).getByText('Give how many participants at least, 1 or more.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a refusal is said at its field, in the backend’s sentence', async () => {
    firstSave.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message:
            'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
          details: 'Invalid value for property policies[0].checkAtStartOrEarlyEnough',
        },
        {
          code: '400',
          message: 'Each reminder lead is given once',
          details: 'Invalid value for property reminderLeads',
        },
      ]),
    );
    const { user } = showScreen();
    await user.click(await screen.findByRole('switch', { name: 'Minimum participants' }));
    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(minimumSection()).getByText(
        'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
      ),
    ).toBeInTheDocument();
    expect(
      within(remindersSection()).getByText('Each reminder lead is given once'),
    ).toBeInTheDocument();
  });

  test('a refusal about a step is said at the steps with the step’s name', async () => {
    firstSave.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'A deadline must be more than zero',
          details: 'Invalid value for property steps[0].deadline',
        },
      ]),
    );
    const { user } = showScreen();
    const bank = await addStep(user, 'Bank details');
    await user.click(within(bank).getByRole('button', { name: 'Add step' }));

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(stepsSection()).getByText('Bank details: A deadline must be more than zero'),
    ).toBeInTheDocument();
  });
});

describe('the steps before the first save', () => {
  test('terms need a text before they join the list', async () => {
    const { user } = showScreen();
    const terms = await addStep(user, 'Terms and conditions');

    await user.click(within(terms).getByRole('button', { name: 'Add step' }));

    expect(
      within(terms).getByText('Terms and conditions need a text or an uploaded file'),
    ).toBeInTheDocument();
    // The editor stays open, and the list has no step yet.
    expect(within(stepsSection()).queryByRole('listitem')).not.toBeInTheDocument();
  });

  test('a step still open in its editor is not passed over by a save', async () => {
    const { user } = showScreen();
    const bank = await addStep(user, 'Bank details');

    expect(await saveAndContinue()).toBe(false);

    expect(
      await within(stepsSection()).findByText('Add or cancel the step that is open first.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();

    // Given up, the step no longer holds the save back.
    await user.click(within(bank).getByRole('button', { name: 'Cancel' }));
    expect(
      within(stepsSection()).queryByText('Add or cancel the step that is open first.'),
    ).not.toBeInTheDocument();
    expect(await saveAndContinue()).toBe(true);
  });

  test('a kind an auction takes once is offered until it is in the list', async () => {
    const { user } = showScreen();
    const bank = await addStep(user, 'Bank details');
    await user.click(within(bank).getByRole('button', { name: 'Add step' }));

    await user.click(within(stepsSection()).getByRole('button', { name: 'Add a step' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Terms and conditions' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Bank details' })).not.toBeInTheDocument();
  });

  test('a step in the list is changed and deleted before anything is saved', async () => {
    const { user } = showScreen();
    const bank = await addStep(user, 'Bank details');
    await user.click(within(bank).getByRole('button', { name: 'Add step' }));

    await user.click(within(stepsSection()).getByRole('button', { name: 'Edit Bank details' }));
    const editor = screen.getByRole('group', { name: 'Step: Bank details' });
    type(within(editor).getByLabelText('Name'), 'Refund account');
    await user.click(within(editor).getByRole('switch', { name: 'Mandatory' }));
    await user.click(within(editor).getByRole('button', { name: 'Done' }));

    expect(within(stepsSection()).getByText('Refund account')).toBeInTheDocument();
    expect(within(stepsSection()).getByText('Optional · by the start')).toBeInTheDocument();

    await user.click(within(stepsSection()).getByRole('button', { name: 'Delete Refund account' }));

    expect(
      within(stepsSection()).getByText('No steps: participants join directly.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a step being added can be given up', async () => {
    const { user } = showScreen();
    const bank = await addStep(user, 'Bank details');

    await user.click(within(bank).getByRole('button', { name: 'Cancel' }));

    expect(
      within(stepsSection()).getByText('No steps: participants join directly.'),
    ).toBeInTheDocument();
  });
});

describe('the reminders', () => {
  test('are five at most, each removed on its own', async () => {
    const { user } = showScreen();
    const add = () => within(remindersSection()).queryByRole('button', { name: 'Add a reminder' });
    await screen.findByRole('switch', { name: 'Minimum participants' });

    for (let count = 0; count < 5; count += 1) await user.click(add()!);

    expect(add()).not.toBeInTheDocument();
    expect(within(remindersSection()).getAllByRole('group')).toHaveLength(5);
    // Each new one is a lead the list does not have yet.
    expect(await saveAndContinue()).toBe(true);
    expect(new Set(firstSave.mock.calls[0]![2].reminderLeads).size).toBe(5);

    await user.click(within(remindersSection()).getByRole('button', { name: 'Remove reminder 5' }));
    expect(within(remindersSection()).getAllByRole('group')).toHaveLength(4);
    expect(add()).toBeInTheDocument();
  });
});

describe('a phase that is set', () => {
  test('shows what it has saved: the minimum, the steps and the leads', async () => {
    showScreen(SET);

    expect(await within(minimumSection()).findByText(savedLineOf('min-1'))).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Minimum participants' })).not.toBeInTheDocument();
    expect(within(stepsSection()).getByText('Terms of sale')).toBeInTheDocument();
    expect(within(stepsSection()).getByText(savedLineOf('s1'))).toBeInTheDocument();
    const reminder = within(remindersSection()).getByRole('group', { name: 'Reminder 1' });
    expect(within(reminder).getByLabelText('Hours')).toHaveValue(24);
  });

  test('left as it is, sends nothing', async () => {
    showScreen(SET);
    await within(stepsSection()).findByText('Terms of sale');

    expect(await saveAndContinue()).toBe(true);

    expect(leadsChange).not.toHaveBeenCalled();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('its reminder leads are changed on their own, with the auction’s version', async () => {
    const { user } = showScreen(SET);
    await within(stepsSection()).findByText('Terms of sale');
    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));
    setLength('Reminder 2', '2');

    expect(await saveAndContinue()).toBe(true);

    expect(leadsChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { reminderLeads: ['PT24H', 'PT2H'] },
      '"1"',
    );
    expect(firstSave).not.toHaveBeenCalled();
    expect(minimumChange).not.toHaveBeenCalled();
  });

  test('its last reminder removed turns the reminders off', async () => {
    const { user } = showScreen(SET);
    await within(stepsSection()).findByText('Terms of sale');
    await user.click(within(remindersSection()).getByRole('button', { name: 'Remove reminder 1' }));

    expect(await saveAndContinue()).toBe(true);

    expect(leadsChange).toHaveBeenCalledWith(expect.anything(), 'a1', { reminderLeads: [] }, '"1"');
  });

  test('a lead given twice is said at the reminders and not sent', async () => {
    const { user } = showScreen(SET);
    await within(stepsSection()).findByText('Terms of sale');
    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));
    setLength('Reminder 2', '24');

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(remindersSection()).getByText('Each reminder lead is given once'),
    ).toBeInTheDocument();
    expect(leadsChange).not.toHaveBeenCalled();
  });
});

describe('the saved minimum participants, on their own', () => {
  const editor = () => screen.getByRole('group', { name: 'Minimum participants' });

  test('are changed under their id, with the auction’s version', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the minimum participants' }));
    expect(within(editor()).getByLabelText('At least')).toHaveValue(4);
    type(within(editor()).getByLabelText('At least'), '6');
    setLength('Check also before the start', '0');
    await user.click(within(editor()).getByRole('button', { name: 'Save minimum' }));

    await waitFor(() =>
      expect(minimumChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'min-1',
        {
          type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
          count: 6,
          preStartValidationDuration: 'PT0S',
        },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Minimum participants' })).not.toBeInTheDocument(),
    );
    // The screen's own form holds nothing unsaved because of it.
    expect(wizard.unsaved.get(4)).toBe(false);
  });

  test('a check under five minutes is said in the editor and not sent', async () => {
    const { user } = showScreen(SET);
    await user.click(await screen.findByRole('button', { name: 'Edit the minimum participants' }));
    setLength('Check also before the start', '0', '4');
    await user.click(within(editor()).getByRole('button', { name: 'Save minimum' }));

    expect(
      await within(editor()).findByText(
        'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
      ),
    ).toBeInTheDocument();
    expect(minimumChange).not.toHaveBeenCalled();
  });

  test('a refused change is said in the editor, in the backend’s sentence', async () => {
    minimumChange.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be greater than 0',
          details: 'Invalid value for property count',
        },
      ]),
    );
    const { user } = showScreen(SET);
    await user.click(await screen.findByRole('button', { name: 'Edit the minimum participants' }));
    await user.click(within(editor()).getByRole('button', { name: 'Save minimum' }));

    expect(
      await within(editor()).findByText('At least: must be greater than 0'),
    ).toBeInTheDocument();
  });

  test('are removed after a question', async () => {
    const { user } = showScreen(SET);

    await user.click(
      await screen.findByRole('button', { name: 'Remove the minimum participants' }),
    );
    const question = await screen.findByRole('alertdialog', {
      name: 'Remove the minimum participants?',
    });
    expect(minimumDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Remove minimum' }));

    await waitFor(() =>
      expect(minimumDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'min-1'),
    );
  });

  test('are added where the set phase has none', async () => {
    const { user } = showScreen(SET_WITHOUT_MINIMUM);

    expect(
      await within(minimumSection()).findByText('No minimum number of participants.'),
    ).toBeInTheDocument();
    await user.click(within(minimumSection()).getByRole('button', { name: 'Add a minimum' }));
    type(within(editor()).getByLabelText('At least'), '3');
    await user.click(within(editor()).getByRole('button', { name: 'Add minimum' }));

    await waitFor(() =>
      expect(minimumAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
        count: 3,
        preStartValidationDuration: 'PT0S',
      }),
    );
  });
});

describe('a published auction', () => {
  test('shows the phase without anything to change', async () => {
    showScreen({
      ...SET,
      status: { type: { PUBLISHED: 'Published' } },
      updateAllowed: false,
    } as unknown as Auction);

    expect(await within(minimumSection()).findByText(savedLineOf('min-1'))).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit the minimum participants' }),
    ).not.toBeInTheDocument();
    expect(
      within(remindersSection()).getByText('24 hours before each deadline'),
    ).toBeInTheDocument();
    expect(
      within(remindersSection()).queryByRole('button', { name: 'Add a reminder' }),
    ).not.toBeInTheDocument();
  });
});

describe('the saved steps, each on its own', () => {
  const editor = () => screen.getByRole('group', { name: 'Step: Terms of sale' });
  const openEditor = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    return editor();
  };

  test('say their kind, the platform’s line of each, and who alone can do them', async () => {
    showScreen({
      ...SET,
      workflow: [
        TERMS_STEP,
        {
          ...TERMS_STEP,
          id: 's2',
          type: { BANK_DETAIL_FORM_STEP: 'x' },
          name: 'Bank details',
          deadline: undefined,
          mandatory: false,
          participantOnly: false,
        },
      ],
    } as unknown as Auction);

    const lines = await within(stepsSection()).findAllByRole('listitem');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveTextContent('Terms of sale');
    await waitFor(() =>
      expect(lines[0]).toHaveTextContent(`Terms and conditions · ${savedLineOf('s1')}`),
    );
    expect(lines[0]).toHaveTextContent('Only the participant can complete it');
    expect(lines[1]).toHaveTextContent(savedLineOf('s2'));
    expect(lines[1]).not.toHaveTextContent('Only the participant');
    // Whether a step is optional and by when it is due is the platform's to say.
    expect(lines[1]).not.toHaveTextContent('Optional · by the start');
  });

  test('are changed whole under their id, with the auction’s version', async () => {
    const { user } = showScreen(SET);

    const step = await openEditor(user);
    type(within(step).getByLabelText('Name'), 'Terms of the sale');
    setLength('Deadline', '48');
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    await waitFor(() => expect(stepChange).toHaveBeenCalledTimes(1));
    expect(stepChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      's1',
      {
        type: 'TNC_FORM_STEP',
        name: 'Terms of the sale',
        mandatory: true,
        deadline: 'PT48H',
        tncText: '<p>Be fair.</p>',
      },
      '"1"',
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Step: Terms of sale' })).not.toBeInTheDocument(),
    );
  });

  test('a refused change is said in the editor at its field, and the editor stays', async () => {
    stepChange.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'A deadline must be more than zero',
          details: 'Invalid value for property deadline',
        },
      ]),
    );
    const { user } = showScreen(SET);

    const step = await openEditor(user);
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    expect(await within(editor()).findByText('A deadline must be more than zero')).toBeVisible();
  });

  test('a refusal about the step as a whole is said in the editor too', async () => {
    stepChange.mockRejectedValue(
      refused(404, 'workflow-step-not-found', 'Requested Workflow Step not found'),
    );
    const { user } = showScreen(SET);

    const step = await openEditor(user);
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    expect(await within(editor()).findByText('Requested Workflow Step not found')).toBeVisible();
  });

  test('keep a saved description: the screen does not offer what the backend would not do', async () => {
    const { user } = showScreen({
      ...SET,
      workflow: [{ ...TERMS_STEP, description: 'Read them.' }],
    } as unknown as Auction);

    const step = await openEditor(user);
    type(within(step).getByLabelText('Description'), '');
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    expect(
      within(step).getByText('A saved description can be changed, but not removed.'),
    ).toBeInTheDocument();
    expect(stepChange).not.toHaveBeenCalled();
  });

  test('are deleted after a question', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Delete Terms of sale' }));
    const question = await screen.findByRole('alertdialog', {
      name: 'Delete the step “Terms of sale”?',
    });
    expect(stepDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Delete step' }));

    await waitFor(() => expect(stepDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 's1'));
  });

  test('are added one at a time; a kind the auction has is not offered again', async () => {
    const { user } = showScreen(SET);

    await user.click(await within(stepsSection()).findByRole('button', { name: 'Add a step' }));
    expect(await screen.findByRole('menuitem', { name: 'Bank details' })).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Terms and conditions' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Bank details' }));
    const step = screen.getByRole('group', { name: 'New step: Bank details' });
    await user.click(within(step).getByRole('switch', { name: 'Mandatory' }));
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    await waitFor(() => expect(stepAdd).toHaveBeenCalledTimes(1));
    expect(stepAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
      type: 'BANK_DETAIL_FORM_STEP',
      phase: 'PRE_AUCTION',
      name: 'Bank details',
      description: 'Choose the bank account refunds are paid to.',
      mandatory: false,
    });
  });

  test('still open in their editor are not passed over by a save', async () => {
    const { user } = showScreen(SET);
    await openEditor(user);

    expect(await saveAndContinue()).toBe(false);

    expect(
      await within(stepsSection()).findByText('Save or cancel the step that is open first.'),
    ).toBeInTheDocument();
    await user.click(within(editor()).getByRole('button', { name: 'Cancel' }));
    expect(await saveAndContinue()).toBe(true);
  });

  test('of a kind without an editor yet can be deleted, not changed', async () => {
    showScreen({
      ...SET,
      workflow: [{ ...TERMS_STEP, id: 's7', type: { KYC_STEP: 'x' }, name: 'Deposit' }],
    } as unknown as Auction);

    expect(await screen.findByRole('button', { name: 'Delete Deposit' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Deposit' })).not.toBeInTheDocument();
  });

  test('of a published auction are shown without anything to change', async () => {
    showScreen({ ...SET, updateAllowed: false } as unknown as Auction);

    expect(await within(stepsSection()).findByText('Terms of sale')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Terms of sale' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Terms of sale' })).not.toBeInTheDocument();
    expect(
      within(stepsSection()).queryByRole('button', { name: 'Add a step' }),
    ).not.toBeInTheDocument();
  });
});

describe('the terms as an uploaded document', () => {
  test('replace the text of a saved step: uploaded first, then named by the step with the upload’s version', async () => {
    const { user, fileInput } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    const step = screen.getByRole('group', { name: 'Step: Terms of sale' });
    await user.click(within(step).getByRole('radio', { name: 'Uploaded document' }));
    expect(within(step).queryByLabelText('Terms')).not.toBeInTheDocument();
    await user.upload(fileInput(), termsPdf());

    expect(await within(step).findByText('terms-of-sale.pdf')).toBeInTheDocument();
    expect(upload).toHaveBeenCalledWith(
      expect.anything(),
      { address: '/api/v1/auctions/a1/workflow/blobs' },
      expect.any(File),
      { asDocument: false },
    );
    expect(
      within(step).getByRole('link', { name: 'Download terms-of-sale.pdf' }),
    ).toBeInTheDocument();
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    await waitFor(() => expect(stepChange).toHaveBeenCalledTimes(1));
    expect(stepChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      's1',
      {
        type: 'TNC_FORM_STEP',
        name: 'Terms of sale',
        mandatory: true,
        deadline: 'PT24H',
        tncBlobId: 'f1',
      },
      // Each upload is a change of the auction: the step is saved with the version it answered.
      '"2"',
    );
  });

  test('hold the step’s save back while the document is on its way', async () => {
    let store: (stored: { id: string; etag: string }) => void = () => undefined;
    upload.mockReturnValue(new Promise((resolve) => (store = resolve)));
    const { user, fileInput } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    const step = screen.getByRole('group', { name: 'Step: Terms of sale' });
    await user.click(within(step).getByRole('radio', { name: 'Uploaded document' }));
    await user.upload(fileInput(), termsPdf());

    // The file is named in the line of uploads before it is stored.
    await waitFor(() =>
      expect(within(step).getByRole('button', { name: 'Save step' })).toBeDisabled(),
    );
    await act(async () => store({ id: 'f1', etag: '"2"' }));
    await waitFor(() =>
      expect(within(step).getByRole('button', { name: 'Save step' })).toBeEnabled(),
    );
  });

  test('are asked for before the step is saved', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    const step = screen.getByRole('group', { name: 'Step: Terms of sale' });
    await user.click(within(step).getByRole('radio', { name: 'Uploaded document' }));
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    expect(
      within(step).getByText('Terms and conditions need a text or an uploaded file'),
    ).toBeInTheDocument();
    expect(stepChange).not.toHaveBeenCalled();
  });

  test('are shown with their name and a download where the step holds one', async () => {
    const { user } = showScreen({
      ...SET,
      workflow: [{ ...TERMS_STEP, tncText: null, tncBlobId: 'f1' }],
    } as unknown as Auction);

    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    const step = screen.getByRole('group', { name: 'Step: Terms of sale' });

    expect(within(step).getByRole('radio', { name: 'Uploaded document' })).toBeChecked();
    expect(await within(step).findByText('terms-of-sale.pdf')).toBeInTheDocument();
    expect(getFile).toHaveBeenCalledWith(
      expect.anything(),
      { address: '/api/v1/auctions/a1/workflow/blobs' },
      'f1',
    );
  });

  test('a refused upload is said at the file, and the step keeps what it had', async () => {
    upload.mockRejectedValue(
      refused(415, 'blob-media-type-not-allowed', 'Invalid Media Type application/zip'),
    );
    const { user, fileInput } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Terms of sale' }));
    const step = screen.getByRole('group', { name: 'Step: Terms of sale' });
    await user.click(within(step).getByRole('radio', { name: 'Uploaded document' }));
    // An archive named like a document: what a file is, the backend reads from its content.
    await user.upload(fileInput(), new File(['PK'], 'terms.pdf', { type: 'application/pdf' }));

    expect(await within(step).findByText('Invalid Media Type application/zip')).toBeInTheDocument();
    await user.click(within(step).getByRole('button', { name: 'Save step' }));
    expect(stepChange).not.toHaveBeenCalled();
  });

  test('go with the first save of the phase like a typed text', async () => {
    const { user, fileInput } = showScreen();

    const terms = await addStep(user, 'Terms and conditions');
    await user.click(within(terms).getByRole('radio', { name: 'Uploaded document' }));
    await user.upload(fileInput(), termsPdf());
    expect(await within(terms).findByText('terms-of-sale.pdf')).toBeInTheDocument();
    await user.click(within(terms).getByRole('button', { name: 'Add step' }));

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).toHaveBeenCalledWith(expect.anything(), 'a1', {
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and conditions',
          description: 'Read and accept the terms and conditions of this auction.',
          mandatory: true,
          tncBlobId: 'f1',
        },
      ],
    });
  });
});

describe('bank details, asked once across both phases', () => {
  test('are not offered before the auction when they are asked after it', async () => {
    const { user } = showScreen({
      ...DRAFT,
      workflow: [
        {
          id: 's9',
          type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
          name: 'Bank details',
          order: 1,
          phase: { POST_AUCTION: 'Post Auction' },
          mandatory: true,
          deadline: 'PT48H',
        },
      ],
    } as unknown as Auction);

    await user.click(await within(stepsSection()).findByRole('button', { name: 'Add a step' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Terms and conditions' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Bank details' })).not.toBeInTheDocument();
  });
});

describe('a step that asks for a form', () => {
  const pick = async (user: ReturnType<typeof userEvent.setup>, field: string, option: RegExp) => {
    await user.click(await screen.findByRole('combobox', { name: field }));
    await user.click(await screen.findByRole('option', { name: option }));
  };

  test('lists the forms to choose from, takes the latest version, and shows what participants fill', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Participation form');
    expect(within(step).queryByRole('combobox', { name: 'Version' })).not.toBeInTheDocument();
    await pick(user, 'Form', /Bidder profile/);

    expect(listFormTypes).toHaveBeenCalledWith(expect.anything());
    expect(await within(step).findByRole('combobox', { name: 'Version' })).toHaveTextContent(
      'Version 2 (latest)',
    );
    expect(
      within(step).getByText(
        'Asks for the company, no longer for the experience · Removed experience · Added company',
      ),
    ).toBeInTheDocument();
    const fields = await within(step).findByRole('group', { name: 'What participants fill' });
    expect(await within(fields).findByText('Company')).toBeInTheDocument();
    expect(within(fields).queryByText('Years of experience')).not.toBeInTheDocument();
    expect(getDefinitionRevision).toHaveBeenCalledWith(expect.anything(), 't1', 2);
  });

  test('goes with the first save: the form, its version and who approves', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Participation form');
    await pick(user, 'Form', /Bidder profile/);
    await within(step).findByRole('combobox', { name: 'Version' });
    await user.click(within(step).getByRole('switch', { name: 'Manual approval' }));
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).toHaveBeenCalledWith(expect.anything(), 'a1', {
      steps: [
        {
          type: 'PARTICIPATION_FORM_STEP',
          name: 'Participation form',
          description: 'Fill in the form to take part in this auction.',
          mandatory: true,
          typeId: 't1',
          revision: 2,
          manualApproval: true,
        },
      ],
    });
  });

  test('is not added without a form', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Custom form');
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(within(step).getByText('Choose the form participants fill.')).toBeInTheDocument();
    expect(within(step).queryByRole('switch', { name: 'Manual approval' })).not.toBeInTheDocument();
  });

  test('an older version can be picked, and its fields are the ones shown', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Custom form');
    await pick(user, 'Form', /Bidder profile/);
    await within(step).findByRole('combobox', { name: 'Version' });
    await pick(user, 'Version', /^Version 1$/);

    const fields = await within(step).findByRole('group', { name: 'What participants fill' });
    expect(await within(fields).findByText('Years of experience')).toBeInTheDocument();
    expect(within(step).getByText('Says profession')).toBeInTheDocument();
    expect(within(step).getByText('A newer version of this form exists.')).toBeInTheDocument();
  });

  test('saved, is said in the platform’s line and keeps its version until a newer one is picked', async () => {
    const { user } = showScreen({ ...SET, workflow: [PROFILE_STEP] } as unknown as Auction);

    const line = await within(stepsSection()).findByRole('listitem');
    await waitFor(() =>
      expect(line).toHaveTextContent(`Participation form · ${savedLineOf(PROFILE_STEP.id)}`),
    );
    // Who approves an entry is part of the platform's line, not said a second time.
    expect(line).not.toHaveTextContent('approved by the auctioneer');

    await user.click(screen.getByRole('button', { name: 'Edit Bidder profile' }));
    const step = screen.getByRole('group', { name: 'Step: Bidder profile' });
    expect(await within(step).findByRole('combobox', { name: 'Form' })).toHaveTextContent(
      'Bidder profile',
    );
    expect(await within(step).findByRole('combobox', { name: 'Version' })).toHaveTextContent(
      /^Version 1$/,
    );
    expect(within(step).getByRole('switch', { name: 'Manual approval' })).toBeChecked();
    await pick(user, 'Version', /Version 2 \(latest\)/);
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    await waitFor(() => expect(stepChange).toHaveBeenCalledTimes(1));
    expect(stepChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      's4',
      {
        type: 'PARTICIPATION_FORM_STEP',
        name: 'Bidder profile',
        description: 'Tell us who is bidding.',
        mandatory: true,
        typeId: 't1',
        revision: 2,
        manualApproval: true,
      },
      '"1"',
    );
  });

  test('a form the backend no longer takes is said at the form', async () => {
    stepAdd.mockRejectedValue(
      refused(409, 'managed-type-deleted', "The managed type 'Bidder profile' is deleted"),
    );
    const { user } = showScreen(SET);

    await user.click(await within(stepsSection()).findByRole('button', { name: 'Add a step' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Custom form' }));
    const step = screen.getByRole('group', { name: 'New step: Custom form' });
    await pick(user, 'Form', /Bidder profile/);
    await within(step).findByRole('combobox', { name: 'Version' });
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(
      await within(step).findByText("The managed type 'Bidder profile' is deleted"),
    ).toBeInTheDocument();
    expect(stepAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
      type: 'FORM_STEP',
      phase: 'PRE_AUCTION',
      name: 'Additional details',
      description: 'Fill in the form.',
      mandatory: true,
      typeId: 't1',
      revision: 2,
    });
  });

  test('holding a form that was deleted since still names it, and says it was deleted', async () => {
    jest.mocked(listFormTypes).mockResolvedValue([SUPPLIER_DETAILS]);
    const { user } = showScreen({ ...SET, workflow: [PROFILE_STEP] } as unknown as Auction);

    await user.click(await screen.findByRole('button', { name: 'Edit Bidder profile' }));
    const step = screen.getByRole('group', { name: 'Step: Bidder profile' });

    expect(await within(step).findByRole('combobox', { name: 'Form' })).toHaveTextContent(
      'Bidder profile (deleted)',
    );
    expect(getFormType).toHaveBeenCalledWith(expect.anything(), 't1');
    expect(
      within(step).getByText('This form was deleted. The step keeps it; a new step can’t take it.'),
    ).toBeInTheDocument();
  });

  test('says so when no form has been made yet', async () => {
    jest.mocked(listFormTypes).mockResolvedValue([]);
    const { user } = showScreen();

    const step = await addStep(user, 'Custom form');

    expect(
      await within(step).findByText('No form has been made yet. Forms are made under Metadata.'),
    ).toBeInTheDocument();
  });

  test('offers to read the forms again when they could not be read', async () => {
    jest.mocked(listFormTypes).mockRejectedValueOnce(new Error('offline'));
    const { user } = showScreen();

    const step = await addStep(user, 'Custom form');
    expect(await within(step).findByText('The forms could not be read.')).toBeInTheDocument();
    await user.click(within(step).getByRole('button', { name: 'Try again' }));

    expect(await within(step).findByRole('combobox', { name: 'Form' })).toBeInTheDocument();
  });
});

describe('a step that asks for a payment', () => {
  type User = ReturnType<typeof userEvent.setup>;
  const headOf = (step: HTMLElement, place: number) =>
    within(step).getByRole('group', { name: `Head ${place}` });
  const choose = async (user: User, within_: HTMLElement, field: string, option: string) => {
    await user.click(within(within_).getByRole('combobox', { name: field }));
    await user.click(await screen.findByRole('option', { name: option }));
  };
  const fill = (head: HTMLElement, name: string, description: string, value: string) => {
    type(within(head).getByLabelText('Name'), name);
    type(within(head).getByLabelText('Description'), description);
    type(within(head).getByLabelText(/^(Amount|Percentage)/), value);
  };
  const NOTHING_KEPT = {
    noAward: 'NON_REFUNDABLE',
    settlement: 'NON_REFUNDABLE',
    unfulfilment: 'NON_REFUNDABLE',
  };

  test('starts paid online, with one deposit whose refund terms are preset', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Payment');

    expect(await within(step).findByRole('radio', { name: 'Online' })).toBeChecked();
    const deposit = headOf(step, 1);
    expect(within(deposit).getByRole('combobox', { name: 'Type' })).toHaveTextContent('Deposit');
    expect(within(deposit).getByRole('combobox', { name: 'Basis' })).toHaveTextContent(
      'Fixed amount',
    );
    expect(within(deposit).getByRole('combobox', { name: 'No award' })).toHaveTextContent(
      'Refundable',
    );
    expect(within(deposit).getByRole('combobox', { name: 'Settlement' })).toHaveTextContent(
      'Refundable',
    );
    expect(within(deposit).getByRole('combobox', { name: 'Unfulfilment' })).toHaveTextContent(
      'Non-refundable',
    );
  });

  test('goes with the first save: how it is paid, its deadline and its heads, a tax taken of the fee', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Payment');
    await user.click(await within(step).findByRole('radio', { name: 'Offline' }));
    fill(headOf(step, 1), 'EMD', 'Earnest money deposit', '50000');
    await choose(user, headOf(step, 1), 'Settlement', 'Counted towards the price');
    await user.click(within(step).getByRole('button', { name: 'Add a head' }));
    expect(within(headOf(step, 2)).getByRole('combobox', { name: 'Type' })).toHaveTextContent(
      'Fee',
    );
    fill(headOf(step, 2), 'Participation fee', 'For taking part', '1000');
    await user.click(within(step).getByRole('button', { name: 'Add a head' }));
    await choose(user, headOf(step, 3), 'Type', 'Tax');
    fill(headOf(step, 3), 'GST', 'GST on the fee', '18');
    await choose(user, headOf(step, 3), 'Taken of', 'Participation fee');
    // A tax follows its head: it answers no outcome of its own.
    expect(
      within(headOf(step, 3)).queryByRole('combobox', { name: 'No award' }),
    ).not.toBeInTheDocument();
    expect(
      within(headOf(step, 3)).getByText('A tax follows the head it is taken of.'),
    ).toBeInTheDocument();
    setLength('Deadline', '24');
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).toHaveBeenCalledWith(expect.anything(), 'a1', {
      steps: [
        {
          type: 'PRE_AUCTION_PAYMENT_STEP',
          name: 'Payment',
          description: 'Pay to take part in this auction.',
          mandatory: true,
          deadline: 'PT24H',
          mode: 'OFFLINE',
          heads: [
            {
              name: 'EMD',
              description: 'Earnest money deposit',
              type: 'DEPOSIT',
              basis: 'FIXED_AMOUNT',
              value: 50000,
              refundTerms: {
                noAward: 'REFUNDABLE',
                settlement: 'CREDITED',
                unfulfilment: 'NON_REFUNDABLE',
              },
            },
            {
              name: 'Participation fee',
              description: 'For taking part',
              type: 'FEE',
              basis: 'FIXED_AMOUNT',
              value: 1000,
              refundTerms: NOTHING_KEPT,
            },
            {
              name: 'GST',
              description: 'GST on the fee',
              type: 'TAX',
              basis: 'PERCENTAGE_OF_HEAD',
              value: 18,
              baseHead: 'Participation fee',
            },
          ],
        },
      ],
    });
  });

  test('is not added while a head is not whole: each problem at its field', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Payment');
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(within(step).getByText('Check the heads of the payment.')).toBeInTheDocument();
    const deposit = headOf(step, 1);
    expect(within(deposit).getByText('Give the head a name.')).toBeInTheDocument();
    expect(within(deposit).getByText('Say what it is for.')).toBeInTheDocument();
    expect(within(deposit).getByText('Enter the amount.')).toBeInTheDocument();

    await user.click(within(step).getByRole('button', { name: 'Remove head 1' }));
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(within(step).getByText('A payment asks for at least one head.')).toBeInTheDocument();
  });

  test('a percentage of the price says which price is meant before the auction', async () => {
    const { user } = showScreen();

    const step = await addStep(user, 'Payment');
    await choose(user, headOf(step, 1), 'Basis', '% of the price');

    expect(within(headOf(step, 1)).getByLabelText(/^Percentage/)).toBeInTheDocument();
    expect(
      within(headOf(step, 1)).getByText('Before the auction the price is the opening price.'),
    ).toBeInTheDocument();
  });

  test('an auction that buys is not offered a deposit counted towards the price', async () => {
    const { user } = showScreen({
      ...DRAFT,
      direction: { REVERSE: 'Reverse' },
    } as unknown as Auction);

    const step = await addStep(user, 'Payment');
    await user.click(within(headOf(step, 1)).getByRole('combobox', { name: 'Settlement' }));

    expect(await screen.findByRole('option', { name: 'Non-refundable' })).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: 'Counted towards the price' }),
    ).not.toBeInTheDocument();
  });

  test('saved, is said in the platform’s line and is changed whole under its id', async () => {
    const { user } = showScreen({ ...SET, workflow: [PAYMENT_STEP] } as unknown as Auction);

    const line = await within(stepsSection()).findByRole('listitem');
    await waitFor(() =>
      expect(line).toHaveTextContent(`Payment · ${savedLineOf(PAYMENT_STEP.id)}`),
    );
    // How it is paid is part of the platform's line, not said a second time.
    expect(line).not.toHaveTextContent('paid online');

    await user.click(screen.getByRole('button', { name: 'Edit Earnest money deposit' }));
    const step = screen.getByRole('group', { name: 'Step: Earnest money deposit' });
    // The screen's own order: the fee, then the tax taken of it.
    expect(within(headOf(step, 1)).getByLabelText('Name')).toHaveValue('Participation fee');
    expect(within(headOf(step, 2)).getByLabelText('Name')).toHaveValue('GST');
    expect(within(headOf(step, 2)).getByRole('combobox', { name: 'Taken of' })).toHaveTextContent(
      'Participation fee',
    );
    type(within(headOf(step, 1)).getByLabelText(/^Amount/), '1500');
    await user.click(within(step).getByRole('button', { name: 'Save step' }));

    await waitFor(() => expect(stepChange).toHaveBeenCalledTimes(1));
    expect(stepChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      's6',
      {
        type: 'PRE_AUCTION_PAYMENT_STEP',
        name: 'Earnest money deposit',
        description: 'Pay the deposit to take part.',
        mandatory: true,
        deadline: 'PT24H',
        mode: 'ONLINE',
        heads: [
          {
            name: 'Participation fee',
            description: 'For taking part',
            type: 'FEE',
            basis: 'FIXED_AMOUNT',
            value: 1500,
            refundTerms: NOTHING_KEPT,
          },
          {
            name: 'GST',
            description: 'GST on the fee',
            type: 'TAX',
            basis: 'PERCENTAGE_OF_HEAD',
            value: 18,
            baseHead: 'Participation fee',
          },
        ],
      },
      '"1"',
    );
  });

  test('a head the backend refuses is said at the heads', async () => {
    stepAdd.mockRejectedValue(
      refused(
        409,
        'payment-head-forward-only',
        'EMD is a deposit counted towards the price, which only a forward auction takes',
      ),
    );
    const { user } = showScreen(SET);

    await user.click(await within(stepsSection()).findByRole('button', { name: 'Add a step' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Payment' }));
    const step = screen.getByRole('group', { name: 'New step: Payment' });
    fill(headOf(step, 1), 'EMD', 'Earnest money deposit', '50000');
    await user.click(within(step).getByRole('button', { name: 'Add step' }));

    expect(
      await within(step).findByText(
        'EMD is a deposit counted towards the price, which only a forward auction takes',
      ),
    ).toBeInTheDocument();
  });

  test('offers to read the ways to pay again when they could not be read', async () => {
    jest.mocked(listPaymentModes).mockRejectedValueOnce(new Error('offline'));
    const { user } = showScreen();

    const step = await addStep(user, 'Payment');
    expect(await within(step).findByText('The ways to pay could not be read.')).toBeInTheDocument();
    await user.click(within(step).getByRole('button', { name: 'Try again' }));

    expect(await within(step).findByRole('radio', { name: 'Online' })).toBeChecked();
  });
});

describe('the platform’s description of the minimum participants', () => {
  test('is shown while the minimum is set up, for the values as they would be saved, and the screen writes no sentence of its own', async () => {
    const { user } = showScreen();

    await user.click(await screen.findByRole('switch', { name: 'Minimum participants' }));
    type(within(minimumSection()).getByLabelText('At least'), '4');
    setLength('Check also before the start', '1');

    await waitFor(
      () =>
        expect(describedIn(minimumSection())).toHaveTextContent(
          'Platform: MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY {"count":4,"preStartValidationDuration":"PT1H"}',
        ),
      { timeout: 3000 },
    );
    expect(within(minimumSection()).queryByText(/^At least 4 participants, checked/)).toBeNull();
  });

  test('is not asked for a minimum the form itself finds wrong', async () => {
    const { user } = showScreen();

    await user.click(await screen.findByRole('switch', { name: 'Minimum participants' }));
    type(within(minimumSection()).getByLabelText('At least'), '0');
    await new Promise((resolve) => setTimeout(resolve, 600));

    for (const [, , policy] of jest.mocked(previewPolicy).mock.calls) {
      expect(policy).not.toMatchObject({ count: 0 });
    }
  });

  test('is shown in the editor of the saved minimum, from what is saved', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the minimum participants' }));
    const editor = screen.getByRole('group', { name: 'Minimum participants' });

    expect(
      await within(editor).findByRole('status', { name: PLATFORM_DESCRIPTION }),
    ).toHaveTextContent(
      'Platform: MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY {"count":4,"preStartValidationDuration":"PT1H"}',
    );
  });
});

describe('the platform’s description of a step before the auction', () => {
  test('is shown while the step is filled in, for the step as it would be saved, with its deadline in words', async () => {
    const { user } = showScreen();
    await screen.findByRole('switch', { name: 'Minimum participants' });

    const terms = await addStep(user, 'Terms and conditions');
    type(within(terms).getByLabelText('Terms'), '<p>Be fair.</p>');
    setLength('Deadline', '24');

    await waitFor(
      () =>
        expect(describedIn(terms)).toHaveTextContent(
          /Platform: TNC_FORM_STEP \{.*"mandatory":true,"deadline":"PT24H","tncText":"<p>Be fair\.<\/p>"\}/,
        ),
      { timeout: 3000 },
    );
    expect(describedIn(terms)).toHaveTextContent('In the platform’s own words.');
    expect(describedIn(terms)).toHaveTextContent('Due PT24H');
    expect(previewStep).toHaveBeenLastCalledWith(
      expect.anything(),
      'a1',
      expect.objectContaining({ type: 'TNC_FORM_STEP', name: 'Terms and conditions' }),
    );
  });

  test('is not asked for a step the form itself finds wrong', async () => {
    const { user } = showScreen();
    await screen.findByRole('switch', { name: 'Minimum participants' });

    // Terms without a text are not a step that can be saved.
    const terms = await addStep(user, 'Terms and conditions');
    setLength('Deadline', '24');
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(previewStep).not.toHaveBeenCalled();
    expect(describedIn(terms)).toBeNull();
  });
});
