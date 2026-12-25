import {
  addPolicy,
  addStep,
  changePostAuctionRules,
  changeStep,
  deletePolicy,
  deleteStep,
  getAuction,
  getSetupSummary,
  previewPolicy,
  previewStep,
  listChoices,
  listPaymentModes,
  setPostAuctionRules,
  updatePolicy,
  type Auction,
} from '@oxneer/api';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, useAuctionSetup } from '../../../../_context';
import { AwardFormProvider } from '../../../../_context/AwardFormContext';
import type { SelfSavingScreen } from '../../../../_hooks/useWizardFrame';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
  PLATFORM_DESCRIPTION,
  describedByItsValues,
  stepDescribedByItsValues,
} from '../../../../testing/auction-testing';
import { Step5Award } from '../Step5Award';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  previewPolicy: jest.fn(),
  previewStep: jest.fn(),
  setPostAuctionRules: jest.fn(),
  changePostAuctionRules: jest.fn(),
  addPolicy: jest.fn(),
  updatePolicy: jest.fn(),
  deletePolicy: jest.fn(),
  addStep: jest.fn(),
  changeStep: jest.fn(),
  deleteStep: jest.fn(),
  listChoices: jest.fn(),
  listPaymentModes: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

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

const firstSave = jest.mocked(setPostAuctionRules);
const settingsChange = jest.mocked(changePostAuctionRules);
const policyAdd = jest.mocked(addPolicy);
const policyChange = jest.mocked(updatePolicy);
const policyDelete = jest.mocked(deletePolicy);
const stepAdd = jest.mocked(addStep);
const stepChange = jest.mocked(changeStep);
const stepDelete = jest.mocked(deleteStep);

const CLEARING = { CLEARING: 'Applies after the auction has completed' };
const NO_LEADS = { preAuction: [], postAuction: [] };
const SETTINGS = { timeZone: 'Asia/Kolkata', currency: 'INR', reminderLeads: NO_LEADS };
// Every auction has its winner rule from its creation.
const WINNER_RULE = {
  id: 'w1',
  name: 'Winner Determination Policy',
  type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' },
  phase: CLEARING,
  pricing: { FIRST_PRICE: 'First price' },
};
const DRAFT: Auction = {
  ...auctionIn('DRAFT'),
  id: 'a1',
  updateAllowed: true,
  settings: SETTINGS,
  policies: [WINNER_RULE],
} as unknown as Auction;
const SEALED = {
  ...DRAFT,
  protocol: { mechanism: { SEALED: 'Sealed' } },
} as unknown as Auction;
const OPEN = { ...DRAFT, protocol: { mechanism: { OPEN: 'Open' } } } as unknown as Auction;
const BUYING = {
  ...DRAFT,
  direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
} as unknown as Auction;

// As the backend reads a set phase back (recorded: auction-with-post-auction-rules-200.json).
const WINNING_AMOUNT_STEP = {
  id: 's2',
  type: { POST_AUCTION_PAYMENT_STEP: 'Post Auction Payment Step' },
  name: 'Winning amount',
  description: 'Pay the price.',
  order: 2,
  phase: { POST_AUCTION: 'Post Auction' },
  mandatory: true,
  deadline: 'PT72H',
  mode: { OFFLINE: 'Offline' },
  heads: [
    {
      name: 'Winning amount',
      description: 'The price of the winning bid',
      type: { PRICE: 'Price' },
      basis: { PERCENTAGE_OF_PRICE: 'Percentage of Price' },
      value: 100,
      baseHead: null,
      refundTerms: { noAward: null, settlement: null, unfulfilment: { REFUNDABLE: 'Refundable' } },
    },
  ],
  participantOnly: false,
};
const BANK_STEP = {
  id: 's1',
  type: { BANK_DETAIL_FORM_STEP: 'Bank Detail Form Step' },
  name: 'Bank details',
  order: 1,
  phase: { POST_AUCTION: 'Post Auction' },
  mandatory: false,
  participantOnly: false,
};
const SET = {
  ...SEALED,
  policies: [
    {
      id: 't1',
      name: 'Earliest offer wins a tie',
      type: { EARLIEST_OFFER_TIE_BREAKING_POLICY: 'Earliest Offer Tie Breaking Policy' },
      phase: CLEARING,
    },
    WINNER_RULE,
    {
      id: 'c1',
      name: 'Award confirmation',
      type: { AWARD_CONFIRMATION_POLICY: 'Award Confirmation Policy' },
      phase: CLEARING,
      confirmWithin: 'PT24H',
      onLapse: { FAIL: 'The auction ends without an award' },
    },
  ],
  workflow: [BANK_STEP, WINNING_AMOUNT_STEP],
  settings: {
    ...SETTINGS,
    reminderLeads: { preAuction: [], postAuction: ['PT24H'] },
    missedDeadlineAction: {
      AWAIT_DECISION: 'The auction waits for the auctioneer, who completes the step for the winner',
    },
  },
} as unknown as Auction;

// As `GET /auctions/model/missed-deadline-action-types` lists them
// (recorded: model-missed-deadline-action-types-200.json).
const MISSED_DEADLINE_ACTIONS = [
  { name: 'END_AUCTION', label: 'The auction ends unfulfilled at once' },
  { name: 'AWAIT_DECISION', label: 'The auction waits for the auctioneer' },
];
const PAYMENT_MODES = [
  { name: 'ONLINE', label: 'Online' },
  { name: 'OFFLINE', label: 'Offline' },
];

function Screen() {
  const setup = useAuctionSetup();
  return (
    <AwardFormProvider setup={setup}>
      <Step5Award />
    </AwardFormProvider>
  );
}

function showScreen(auction: Auction = DRAFT) {
  const opened = { data: auction, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  jest.mocked(getSetupSummary).mockResolvedValue({} as never);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <Screen />
    </AuctionSetupProvider>,
  );
  return { user: userEvent.setup() };
}

/** What the footer's "Save & continue" does: asks the screen to save itself. */
async function saveAndContinue(): Promise<boolean> {
  let saved = false;
  await act(async () => {
    saved = (await wizard.screens.get(5)?.save()) ?? false;
  });
  return saved;
}

type User = ReturnType<typeof userEvent.setup>;
const winnerSection = () => screen.getByRole('region', { name: 'Winner' });
const stepsSection = () => screen.getByRole('region', { name: 'Steps after the award' });
const remindersSection = () => screen.getByRole('region', { name: 'Reminders' });
const MISSED_DEADLINE = 'When the winner misses a deadline';
const missedDeadlineSection = () => screen.getByRole('region', { name: MISSED_DEADLINE });
const tieChoices = () =>
  within(winnerSection()).queryByRole('radiogroup', { name: 'Tie-breaking' });
const confirmationSwitch = () =>
  within(winnerSection()).getByRole('switch', { name: 'Award confirmation' });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
/** Sets a length given in hours and minutes, in the group of that name. */
function setLength(name: string, hours: string, minutes = '0') {
  const group = screen.getByRole('group', { name });
  type(within(group).getByLabelText('Hours'), hours);
  type(within(group).getByLabelText('Minutes'), minutes);
}

async function openStepMenu(user: User) {
  await user.click(within(stepsSection()).getByRole('button', { name: 'Add a step' }));
  return screen.findAllByRole('menuitem');
}

async function openNewStep(user: User, kind: string) {
  await user.click(within(stepsSection()).getByRole('button', { name: 'Add a step' }));
  await user.click(await screen.findByRole('menuitem', { name: kind }));
  return screen.getByRole('group', { name: `New step: ${kind}` });
}

/** Adds the payment of the whole price as it comes, due the given hours after the award. */
async function addWinningAmount(user: User, dueAfterHours: string) {
  const payment = await openNewStep(user, 'Payment');
  await within(payment).findByRole('radio', { name: 'Online' });
  setLength('Deadline', dueAfterHours);
  await user.click(within(payment).getByRole('button', { name: 'Add step' }));
}

const DEADLINE_NEEDED = 'After the auction a mandatory step and every payment need a deadline';

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(previewPolicy).mockImplementation(describedByItsValues);
  jest.mocked(previewStep).mockImplementation(stepDescribedByItsValues);
  wizard.screens.clear();
  wizard.unsaved.clear();
  firstSave.mockResolvedValue({ id: 'a1', etag: '"2"' });
  settingsChange.mockResolvedValue({ etag: '"2"' });
  policyAdd.mockResolvedValue({ id: 'new-1', etag: '"2"' });
  policyChange.mockResolvedValue({ etag: '"2"' });
  policyDelete.mockResolvedValue({ etag: '"2"' });
  stepAdd.mockResolvedValue({ id: 'new-step', etag: '"2"' });
  stepChange.mockResolvedValue({ etag: '"2"' });
  stepDelete.mockResolvedValue({ etag: '"2"' });
  jest.mocked(listPaymentModes).mockResolvedValue(PAYMENT_MODES);
  jest
    .mocked(listChoices)
    .mockImplementation(async (_api, list) =>
      list === 'missedDeadlineActions' ? MISSED_DEADLINE_ACTIONS : [],
    );
});

describe('a phase that is not set yet', () => {
  test('says who wins and asks for nothing more: a save sends nothing', async () => {
    showScreen();

    expect(
      await within(winnerSection()).findByText('The highest bid wins and pays its own price'),
    ).toBeInTheDocument();
    expect(
      within(winnerSection()).getByText(
        'Second price is not available yet: the winner pays their own offer (First price)',
      ),
    ).toBeInTheDocument();
    expect(confirmationSwitch()).not.toBeChecked();
    expect(
      within(winnerSection()).getByText(
        'The winner is awarded at the close, without a confirmation',
      ),
    ).toBeInTheDocument();
    expect(
      within(stepsSection()).getByText('No steps: nothing is asked of the winner on the platform.'),
    ).toBeInTheDocument();
    expect(within(remindersSection()).getByText('No reminders.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: MISSED_DEADLINE })).not.toBeInTheDocument();

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('says that the lowest ask wins where the auction buys', async () => {
    showScreen(BUYING);

    expect(
      await within(winnerSection()).findByText('The lowest ask wins and is paid its own price'),
    ).toBeInTheDocument();
  });

  test('asks how a tie is broken only where offers can tie, and presets no answer', async () => {
    showScreen(SEALED);

    const choices = await waitFor(() => {
      const group = tieChoices();
      expect(group).toBeInTheDocument();
      return group as HTMLElement;
    });
    const radios = within(choices).getAllByRole('radio');
    expect(radios.map((radio) => radio.textContent)).toEqual([
      expect.stringMatching(/^Earliest offer wins a tie/),
      expect.stringMatching(/^Random/),
    ]);
    for (const radio of radios) expect(radio).not.toBeChecked();
  });

  test('does not ask for a tie rule in an open auction, nor before the offer rules are saved', async () => {
    showScreen(OPEN);
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');
    expect(tieChoices()).not.toBeInTheDocument();
  });

  test('is saved whole by one call: the tie rule, the confirmation, the steps, the leads and the choice', async () => {
    const { user } = showScreen(SEALED);

    await user.click(await within(winnerSection()).findByRole('radio', { name: /^Random/ }));
    await user.click(confirmationSwitch());
    setLength('Confirm within', '48');
    await user.click(within(winnerSection()).getByRole('radio', { name: 'Award' }));

    await addWinningAmount(user, '72');
    expect(
      within(stepsSection()).getByText('Mandatory · due 72 hours after the award'),
    ).toBeInTheDocument();

    // A mandatory step: now the question of a missed deadline is asked, with no answer preset.
    const answers = within(await screen.findByRole('region', { name: MISSED_DEADLINE }));
    const waits = await answers.findByRole('radio', { name: /^I decide\./ });
    expect(waits).not.toBeChecked();
    expect(answers.getByRole('radio', { name: /^The auction ends\./ })).not.toBeChecked();
    await user.click(waits);

    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));
    setLength('Reminder 1', '2');
    expect(wizard.unsaved.get(5)).toBe(true);

    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledTimes(1);
    expect(firstSave).toHaveBeenCalledWith(expect.anything(), 'a1', {
      policies: [
        { type: 'RANDOM_TIE_BREAKING_POLICY', name: 'A tie is broken at random' },
        {
          type: 'AWARD_CONFIRMATION_POLICY',
          name: 'Award confirmation',
          confirmWithin: 'PT48H',
          onLapse: 'AWARD',
        },
      ],
      steps: [
        {
          type: 'POST_AUCTION_PAYMENT_STEP',
          name: 'Payment',
          description: 'Pay what is due after the award.',
          mandatory: true,
          deadline: 'PT72H',
          mode: 'ONLINE',
          heads: [
            {
              name: 'Winning amount',
              description: 'The price of the winning bid',
              type: 'PRICE',
              basis: 'PERCENTAGE_OF_PRICE',
              value: 100,
              refundTerms: { unfulfilment: 'REFUNDABLE' },
            },
          ],
        },
      ],
      reminderLeads: ['PT2H'],
      missedDeadlineAction: 'AWAIT_DECISION',
    });
    await waitFor(() => expect(wizard.unsaved.get(5)).toBe(false));
  });

  test('offers the winner a custom form, bank details and a payment: no terms, no participation form', async () => {
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');

    const kinds = await openStepMenu(user);

    expect(kinds.map((kind) => kind.textContent)).toEqual([
      'Custom form',
      'Bank details',
      'Payment',
    ]);
  });

  test('a mandatory step of the winner needs a deadline, an optional one does not', async () => {
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');

    const bank = await openNewStep(user, 'Bank details');
    expect(within(bank).getByText('The winner must complete this step')).toBeInTheDocument();
    await user.click(within(bank).getByRole('button', { name: 'Add step' }));
    expect(within(bank).getByText(DEADLINE_NEEDED)).toBeInTheDocument();

    await user.click(within(bank).getByRole('switch', { name: 'Mandatory' }));
    await user.click(within(bank).getByRole('button', { name: 'Add step' }));

    expect(
      within(stepsSection()).getByText('Optional · no deadline of its own'),
    ).toBeInTheDocument();
    // Nothing is mandatory: the question of a missed deadline is not asked.
    expect(screen.queryByRole('region', { name: MISSED_DEADLINE })).not.toBeInTheDocument();
  });

  test('the answer to a missed deadline goes with the last mandatory step: the next one asks again', async () => {
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');
    await addWinningAmount(user, '72');
    await user.click(
      await within(missedDeadlineSection()).findByRole('radio', { name: /^The auction ends\./ }),
    );

    await user.click(within(stepsSection()).getByRole('button', { name: 'Delete Payment' }));
    expect(screen.queryByRole('region', { name: MISSED_DEADLINE })).not.toBeInTheDocument();

    await addWinningAmount(user, '48');
    const answers = within(missedDeadlineSection());
    expect(await answers.findByRole('radio', { name: /^The auction ends\./ })).not.toBeChecked();
    expect(answers.getByRole('radio', { name: /^I decide\./ })).not.toBeChecked();

    // Unanswered, the step is saved without the answer: the summary then says it is missing.
    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]?.[2]).not.toHaveProperty('missedDeadlineAction');
  });

  test('a payment that takes a share of the price can’t be made optional', async () => {
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');

    const payment = await openNewStep(user, 'Payment');

    expect(within(payment).getByRole('switch', { name: 'Mandatory' })).toBeDisabled();
    expect(
      within(payment).getByText('A payment that takes a share of the price is mandatory.'),
    ).toBeInTheDocument();
  });

  test('where the auction buys, a payment of the winner starts with a fee: no share of the price', async () => {
    const { user } = showScreen(BUYING);
    await within(winnerSection()).findByText('The lowest ask wins and is paid its own price');

    const payment = await openNewStep(user, 'Payment');
    const head = within(payment).getByRole('group', { name: 'Head 1' });

    expect(within(head).getByRole('combobox', { name: 'Type' })).toHaveTextContent('Fee');
    expect(within(head).getByLabelText('Name')).toHaveValue('');
    expect(within(payment).getByRole('switch', { name: 'Mandatory' })).toBeEnabled();
  });

  test('a confirmation of no time says so at the field and sends nothing', async () => {
    const { user } = showScreen();
    await user.click(await within(winnerSection()).findByRole('switch'));
    setLength('Confirm within', '0');

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(winnerSection()).getByText(
        'Give how long you have to confirm the award, more than 0.',
      ),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a refusal is said at its field, in the backend’s sentence', async () => {
    firstSave.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be longer than or equal to 1 milli',
          details: 'Invalid value for property policies[0].confirmWithin',
        },
        {
          code: '400',
          message: 'Each reminder lead is given once',
          details: 'Invalid value for property reminderLeads',
        },
        {
          code: '400',
          message: DEADLINE_NEEDED,
          details: 'Invalid value for property steps[0].postAuctionDeadlineGiven',
        },
      ]),
    );
    const { user } = showScreen();
    await user.click(await within(winnerSection()).findByRole('switch'));
    await addWinningAmount(user, '72');

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(winnerSection()).getByText('must be longer than or equal to 1 milli'),
    ).toBeInTheDocument();
    expect(
      within(remindersSection()).getByText('Each reminder lead is given once'),
    ).toBeInTheDocument();
    expect(within(stepsSection()).getByText(`Payment: ${DEADLINE_NEEDED}`)).toBeInTheDocument();
    // What was typed stays, to be corrected.
    expect(confirmationSwitch()).toBeChecked();
  });

  test('a refused tie rule is said where it is chosen', async () => {
    firstSave.mockRejectedValue(
      refused(
        409,
        'policy-not-for-mechanism',
        'Random Tie Breaking Policy does not apply to Open auctions',
      ),
    );
    const { user } = showScreen(SEALED);
    await user.click(await within(winnerSection()).findByRole('radio', { name: /^Random/ }));

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(winnerSection()).getByText(
        'Random Tie Breaking Policy does not apply to Open auctions',
      ),
    ).toBeInTheDocument();
  });

  test('shares of the price above the whole of it are said at the steps', async () => {
    firstSave.mockRejectedValue(
      refused(
        409,
        'price-heads-above-full-price',
        'The price heads of the post-auction payments would make up 130% of the price, more than the whole of it',
      ),
    );
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');
    await addWinningAmount(user, '72');

    expect(await saveAndContinue()).toBe(false);

    expect(within(stepsSection()).getByText(/would make up 130% of the price/)).toBeInTheDocument();
  });

  test('a save does not pass over a step still open in its editor', async () => {
    const { user } = showScreen();
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');
    await openNewStep(user, 'Bank details');

    expect(await saveAndContinue()).toBe(false);

    expect(
      within(stepsSection()).getByText('Add or cancel the step that is open first.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });
});

describe('a phase that is set', () => {
  test('is shown as it is saved: the tie rule and the confirmation in words, the steps as lines', async () => {
    showScreen(SET);

    expect(
      await within(winnerSection()).findByText('The earliest offer wins a tie'),
    ).toBeInTheDocument();
    expect(
      within(winnerSection()).getByText(
        'You confirm the award within 24 hours of the close; an undecided award ends the auction without a winner',
      ),
    ).toBeInTheDocument();
    expect(tieChoices()).not.toBeInTheDocument();
    expect(within(winnerSection()).queryByRole('switch')).not.toBeInTheDocument();

    expect(
      within(stepsSection()).getByText('Optional · no deadline of its own'),
    ).toBeInTheDocument();
    expect(
      within(stepsSection()).getByText('Mandatory · due 72 hours after the award'),
    ).toBeInTheDocument();
    expect(within(stepsSection()).getByText(/paid offline/)).toBeInTheDocument();

    const answers = within(missedDeadlineSection());
    expect(await answers.findByRole('radio', { name: /^I decide\./ })).toBeChecked();
    expect(
      within(screen.getByRole('group', { name: 'Reminder 1' })).getByLabelText('Hours'),
    ).toHaveValue(24);
  });

  test('a save patches the leads and the choice that differ, with the auction’s version', async () => {
    const { user } = showScreen(SET);
    const answers = within(missedDeadlineSection());
    await user.click(await answers.findByRole('radio', { name: /^The auction ends\./ }));
    await user.click(within(remindersSection()).getByRole('button', { name: 'Add a reminder' }));
    setLength('Reminder 2', '2');
    expect(wizard.unsaved.get(5)).toBe(true);

    expect(await saveAndContinue()).toBe(true);

    expect(settingsChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { reminderLeads: ['PT24H', 'PT2H'], missedDeadlineAction: 'END_AUCTION' },
      '"1"',
    );
    expect(firstSave).not.toHaveBeenCalled();
    await waitFor(() => expect(wizard.unsaved.get(5)).toBe(false));
  });

  test('a save with nothing changed sends nothing', async () => {
    showScreen(SET);
    await within(winnerSection()).findByText('The earliest offer wins a tie');

    expect(await saveAndContinue()).toBe(true);

    expect(settingsChange).not.toHaveBeenCalled();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a refused change of the leads is said at them', async () => {
    settingsChange.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'A phase takes at most 5 reminder leads',
          details: 'Invalid value for property reminderLeads',
        },
      ]),
    );
    const { user } = showScreen(SET);
    await user.click(
      await within(remindersSection()).findByRole('button', { name: 'Remove reminder 1' }),
    );

    expect(await saveAndContinue()).toBe(false);

    expect(settingsChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { reminderLeads: [] },
      '"1"',
    );
    expect(
      within(remindersSection()).getByText('A phase takes at most 5 reminder leads'),
    ).toBeInTheDocument();
  });

  test('without a mandatory step does not ask what a missed deadline does', async () => {
    showScreen({ ...SET, workflow: [BANK_STEP] } as unknown as Auction);

    await within(winnerSection()).findByText('The earliest offer wins a tie');
    expect(screen.queryByRole('region', { name: MISSED_DEADLINE })).not.toBeInTheDocument();
  });
});

describe('the winner’s steps of a set phase', () => {
  /** The auction as the next read gives it: after a change the screen follows the backend. */
  const readsFromNowOn = (auction: Auction) =>
    jest.mocked(getAuction).mockResolvedValue({ data: auction, etag: '"2"' });
  const WITHOUT_THE_PAYMENT = {
    ...SET,
    workflow: [BANK_STEP],
    // The backend drops the answer with the last mandatory step.
    settings: { ...SETTINGS, reminderLeads: { preAuction: [], postAuction: ['PT24H'] } },
  } as unknown as Auction;
  const WITH_A_NEW_PAYMENT = {
    ...WITHOUT_THE_PAYMENT,
    workflow: [BANK_STEP, { ...WINNING_AMOUNT_STEP, id: 's3' }],
  } as unknown as Auction;

  test('a saved step is changed whole, under its id and with the auction’s version', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Winning amount' }));
    const editor = screen.getByRole('group', { name: 'Step: Winning amount' });
    await within(editor).findByRole('radio', { name: 'Offline' });
    setLength('Deadline', '96');
    await user.click(within(editor).getByRole('button', { name: 'Save step' }));

    await waitFor(() =>
      expect(stepChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        's2',
        {
          type: 'POST_AUCTION_PAYMENT_STEP',
          name: 'Winning amount',
          description: 'Pay the price.',
          mandatory: true,
          deadline: 'PT96H',
          mode: 'OFFLINE',
          heads: [
            {
              name: 'Winning amount',
              description: 'The price of the winning bid',
              type: 'PRICE',
              basis: 'PERCENTAGE_OF_PRICE',
              value: 100,
              refundTerms: { unfulfilment: 'REFUNDABLE' },
            },
          ],
        },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Step: Winning amount' })).not.toBeInTheDocument(),
    );
  });

  test('a step is added on its own, of a kind the auction does not hold yet', async () => {
    const { user } = showScreen({ ...SET, workflow: [WINNING_AMOUNT_STEP] } as unknown as Auction);
    await within(stepsSection()).findByText('Mandatory · due 72 hours after the award');

    const kinds = await openStepMenu(user);
    expect(kinds.map((kind) => kind.textContent)).toEqual([
      'Custom form',
      'Bank details',
      'Payment',
    ]);
    await user.click(screen.getByRole('menuitem', { name: 'Bank details' }));
    const editor = screen.getByRole('group', { name: 'New step: Bank details' });
    setLength('Deadline', '48');
    await user.click(within(editor).getByRole('button', { name: 'Add step' }));

    await waitFor(() =>
      expect(stepAdd).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        expect.objectContaining({
          type: 'BANK_DETAIL_FORM_STEP',
          phase: 'POST_AUCTION',
          mandatory: true,
          deadline: 'PT48H',
        }),
      ),
    );
  });

  test('bank details the auction already asks for are not offered again', async () => {
    const { user } = showScreen(SET);
    await within(stepsSection()).findByText('Optional · no deadline of its own');

    const kinds = await openStepMenu(user);

    expect(kinds.map((kind) => kind.textContent)).toEqual(['Custom form', 'Payment']);
  });

  test('a step is deleted after a question', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Delete Bank details' }));
    const question = await screen.findByRole('alertdialog', {
      name: 'Delete the step “Bank details”?',
    });
    expect(within(question).getByText('The winner is no longer asked for it.')).toBeInTheDocument();
    expect(stepDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Delete step' }));

    await waitFor(() => expect(stepDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 's1'));
  });

  test('the answer to a missed deadline goes with the last mandatory step, and is asked again, unanswered, when one comes back', async () => {
    const { user } = showScreen(SET);
    expect(
      await within(missedDeadlineSection()).findByRole('radio', { name: /^I decide\./ }),
    ).toBeChecked();

    readsFromNowOn(WITHOUT_THE_PAYMENT);
    await user.click(screen.getByRole('button', { name: 'Delete Winning amount' }));
    await user.click(await screen.findByRole('button', { name: 'Delete step' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: MISSED_DEADLINE })).not.toBeInTheDocument(),
    );

    readsFromNowOn(WITH_A_NEW_PAYMENT);
    await addWinningAmount(user, '72');
    const answers = within(await screen.findByRole('region', { name: MISSED_DEADLINE }));
    expect(await answers.findByRole('radio', { name: /^I decide\./ })).not.toBeChecked();
    expect(answers.getByRole('radio', { name: /^The auction ends\./ })).not.toBeChecked();
    // Nothing is held that is not saved: the answer went with the step, on the backend too.
    expect(wizard.unsaved.get(5)).toBe(false);

    await user.click(answers.getByRole('radio', { name: /^The auction ends\./ }));
    expect(await saveAndContinue()).toBe(true);

    expect(settingsChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { missedDeadlineAction: 'END_AUCTION' },
      expect.any(String),
    );
  });

  test('a save does not pass over a saved step still open in its editor', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit Bank details' }));
    expect(await saveAndContinue()).toBe(false);

    expect(
      within(stepsSection()).getByText('Save or cancel the step that is open first.'),
    ).toBeInTheDocument();
    expect(settingsChange).not.toHaveBeenCalled();
  });
});

describe('the tie rule of a set phase', () => {
  const tieEditor = () => screen.getByRole('group', { name: 'Tie rule' });
  const WITHOUT_TIE_RULE = {
    ...SET,
    policies: (SET.policies ?? []).filter((policy) => policy.id !== 't1'),
  } as unknown as Auction;
  const MADE_OPEN = { ...SET, protocol: { mechanism: { OPEN: 'Open' } } } as unknown as Auction;

  test('is changed to the other one: the saved rule is deleted, then the chosen one added', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Change the tie rule' }));
    expect(
      within(tieEditor()).getByRole('radio', { name: /^Earliest offer wins a tie/ }),
    ).toBeChecked();
    await user.click(within(tieEditor()).getByRole('radio', { name: /^Random/ }));
    await user.click(within(tieEditor()).getByRole('button', { name: 'Save tie rule' }));

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'RANDOM_TIE_BREAKING_POLICY',
        name: 'A tie is broken at random',
      }),
    );
    expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 't1');
    // The backend takes one tie rule only, and no change of its kind.
    expect(policyDelete.mock.invocationCallOrder[0]).toBeLessThan(
      policyAdd.mock.invocationCallOrder[0] ?? 0,
    );
    expect(policyChange).not.toHaveBeenCalled();
  });

  test('saved as it is sends nothing', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Change the tie rule' }));
    await user.click(within(tieEditor()).getByRole('button', { name: 'Save tie rule' }));

    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Tie rule' })).not.toBeInTheDocument(),
    );
    expect(policyDelete).not.toHaveBeenCalled();
    expect(policyAdd).not.toHaveBeenCalled();
  });

  test('is removed after a question', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Remove the tie rule' }));
    const question = await screen.findByRole('alertdialog', { name: 'Remove the tie rule?' });
    expect(policyDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Remove tie rule' }));

    await waitFor(() => expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 't1'));
  });

  test('is chosen where the set phase has none', async () => {
    const { user } = showScreen(WITHOUT_TIE_RULE);

    expect(await within(winnerSection()).findByText('No tie rule is chosen.')).toBeInTheDocument();
    await user.click(within(winnerSection()).getByRole('button', { name: 'Choose a tie rule' }));
    // Neither is preset.
    expect(within(tieEditor()).queryByRole('radio', { checked: true })).not.toBeInTheDocument();
    await user.click(within(tieEditor()).getByRole('button', { name: 'Add tie rule' }));
    expect(within(tieEditor()).getByRole('alert')).toHaveTextContent('Choose how a tie is broken.');
    expect(policyAdd).not.toHaveBeenCalled();

    await user.click(
      within(tieEditor()).getByRole('radio', { name: /^Earliest offer wins a tie/ }),
    );
    await user.click(within(tieEditor()).getByRole('button', { name: 'Add tie rule' }));

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
        name: 'Earliest offer wins a tie',
      }),
    );
  });

  test('a refusal is said beside it, in the backend’s sentence', async () => {
    const NOT_FOR_OPEN = 'Random Tie Breaking Policy does not apply to Open auctions';
    policyAdd.mockRejectedValue(refused(409, 'policy-not-for-mechanism', NOT_FOR_OPEN));
    const { user } = showScreen(WITHOUT_TIE_RULE);

    await user.click(await screen.findByRole('button', { name: 'Choose a tie rule' }));
    await user.click(within(tieEditor()).getByRole('radio', { name: /^Random/ }));
    await user.click(within(tieEditor()).getByRole('button', { name: 'Add tie rule' }));

    expect(await within(tieEditor()).findByText(NOT_FOR_OPEN)).toBeInTheDocument();
  });

  test('left behind on an auction whose offers can’t tie is said not to apply, and is only deleted', async () => {
    const { user } = showScreen(MADE_OPEN);

    expect(
      await within(winnerSection()).findByText('The earliest offer wins a tie'),
    ).toBeInTheDocument();
    expect(
      within(winnerSection()).getByText('Offers can’t tie in this auction: delete the tie rule.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change the tie rule' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete the tie rule' }));
    const question = await screen.findByRole('alertdialog', { name: 'Delete the tie rule?' });
    await user.click(within(question).getByRole('button', { name: 'Delete tie rule' }));

    await waitFor(() => expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 't1'));
  });
});

describe('the award confirmation of a set phase', () => {
  const confirmationEditor = () => screen.getByRole('group', { name: 'Award confirmation' });
  const WITHOUT_CONFIRMATION = {
    ...SET,
    policies: (SET.policies ?? []).filter((policy) => policy.id !== 'c1'),
  } as unknown as Auction;

  test('is changed on its own, under its id and with the auction’s version', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the award confirmation' }));
    setLength('Confirm within', '48');
    await user.click(within(confirmationEditor()).getByRole('radio', { name: 'Award' }));
    await user.click(
      within(confirmationEditor()).getByRole('button', { name: 'Save confirmation' }),
    );

    await waitFor(() =>
      expect(policyChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'c1',
        {
          type: 'AWARD_CONFIRMATION_POLICY',
          name: 'Award confirmation',
          confirmWithin: 'PT48H',
          onLapse: 'AWARD',
        },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Award confirmation' })).not.toBeInTheDocument(),
    );
  });

  test('of no time says so at the field and sends nothing', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the award confirmation' }));
    setLength('Confirm within', '0');
    await user.click(
      within(confirmationEditor()).getByRole('button', { name: 'Save confirmation' }),
    );

    expect(
      within(confirmationEditor()).getByText(
        'Give how long you have to confirm the award, more than 0.',
      ),
    ).toBeInTheDocument();
    expect(policyChange).not.toHaveBeenCalled();
  });

  test('a refused change is said beside it, in the backend’s sentence', async () => {
    policyChange.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be longer than or equal to 1 milli',
          details: 'Invalid value for property confirmWithin',
        },
      ]),
    );
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the award confirmation' }));
    setLength('Confirm within', '48');
    await user.click(
      within(confirmationEditor()).getByRole('button', { name: 'Save confirmation' }),
    );

    expect(
      await within(confirmationEditor()).findByText(
        'Confirm within: must be longer than or equal to 1 milli',
      ),
    ).toBeInTheDocument();
  });

  test('is removed after a question', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Remove the award confirmation' }));
    const question = await screen.findByRole('alertdialog', {
      name: 'Remove the award confirmation?',
    });
    expect(policyDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Remove confirmation' }));

    await waitFor(() => expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'c1'));
  });

  test('is added where the set phase has none', async () => {
    const { user } = showScreen(WITHOUT_CONFIRMATION);

    expect(
      await within(winnerSection()).findByText(
        'The winner is awarded at the close, without a confirmation',
      ),
    ).toBeInTheDocument();
    await user.click(within(winnerSection()).getByRole('button', { name: 'Add a confirmation' }));
    await user.click(
      within(confirmationEditor()).getByRole('button', { name: 'Add confirmation' }),
    );

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'AWARD_CONFIRMATION_POLICY',
        name: 'Award confirmation',
        confirmWithin: 'PT24H',
        onLapse: 'FAIL',
      }),
    );
  });
});

describe('the winner rule’s name', () => {
  const nameEditor = () => screen.getByRole('group', { name: 'Winner rule’s name' });

  test('is shown, and edited on its own: the rule is sent whole with its first price', async () => {
    const { user } = showScreen(DRAFT);

    expect(
      await within(winnerSection()).findByText('Winner Determination Policy'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit the winner rule’s name' }));
    type(within(nameEditor()).getByLabelText('Name'), 'Highest bid wins');
    await user.click(within(nameEditor()).getByRole('button', { name: 'Save name' }));

    await waitFor(() =>
      expect(policyChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'w1',
        { type: 'WINNER_DETERMINATION_POLICY', name: 'Highest bid wins', pricing: 'FIRST_PRICE' },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Winner rule’s name' })).not.toBeInTheDocument(),
    );
  });

  test('is needed: an empty one is stopped at the field', async () => {
    const { user } = showScreen(DRAFT);

    await user.click(await screen.findByRole('button', { name: 'Edit the winner rule’s name' }));
    type(within(nameEditor()).getByLabelText('Name'), '  ');
    await user.click(within(nameEditor()).getByRole('button', { name: 'Save name' }));

    expect(within(nameEditor()).getByText('Give the rule a name.')).toBeInTheDocument();
    expect(policyChange).not.toHaveBeenCalled();
  });
});

describe('a published auction', () => {
  test('is shown as it is, with nothing to change', async () => {
    showScreen({
      ...SET,
      status: { type: { PUBLISHED: 'Published' } },
      updateAllowed: false,
    } as unknown as Auction);

    expect(
      await within(winnerSection()).findByText('The earliest offer wins a tie'),
    ).toBeInTheDocument();
    // Nothing of the winner's part is changed any more: not the rule's name, the tie rule or the confirmation.
    expect(within(winnerSection()).queryByRole('button')).not.toBeInTheDocument();
    expect(within(stepsSection()).queryByRole('button')).not.toBeInTheDocument();
    expect(
      within(remindersSection()).getByText('24 hours before each deadline'),
    ).toBeInTheDocument();
    expect(within(remindersSection()).queryByRole('button')).not.toBeInTheDocument();
    const answers = within(missedDeadlineSection());
    expect(await answers.findByRole('radio', { name: /^I decide\./ })).toBeChecked();
    expect(answers.getByRole('radio', { name: /^The auction ends\./ })).toBeDisabled();
  });

  test('that asks for nothing after the close says so', async () => {
    showScreen({ ...DRAFT, updateAllowed: false } as unknown as Auction);

    expect(
      await within(winnerSection()).findByText(
        'The winner is awarded at the close, without a confirmation',
      ),
    ).toBeInTheDocument();
    expect(within(winnerSection()).queryByRole('switch')).not.toBeInTheDocument();
  });
});

describe('the platform’s description of the award’s rules', () => {
  const described = (place: HTMLElement) =>
    within(place).queryAllByRole('status', { name: PLATFORM_DESCRIPTION });
  const saidIn = (place: HTMLElement) =>
    described(place)
      .map((one) => one.textContent)
      .join(' | ');

  test('the confirmation being set up is described for the values as they would be saved, and the screen writes no sentence of its own', async () => {
    const { user } = showScreen(OPEN);
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');

    await user.click(confirmationSwitch());
    setLength('Confirm within', '48');
    await user.click(within(winnerSection()).getByRole('radio', { name: 'Award' }));

    await waitFor(
      () =>
        expect(saidIn(winnerSection())).toContain(
          'Platform: AWARD_CONFIRMATION_POLICY {"confirmWithin":"PT48H","onLapse":"AWARD"}',
        ),
      { timeout: 3000 },
    );
    expect(within(winnerSection()).queryByText(/^You confirm the award within/)).toBeNull();
  });

  test('a confirmation that is off is not described', async () => {
    showScreen(OPEN);
    await within(winnerSection()).findByText('The highest bid wins and pays its own price');

    expect(described(winnerSection())).toHaveLength(0);
    expect(previewPolicy).not.toHaveBeenCalled();
  });

  test('the tie rule chosen is described, and none before one is chosen', async () => {
    const { user } = showScreen(SEALED);
    const random = await within(winnerSection()).findByRole('radio', { name: /^Random/ });
    expect(described(winnerSection())).toHaveLength(0);

    await user.click(random);

    await waitFor(
      () => expect(saidIn(winnerSection())).toContain('Platform: RANDOM_TIE_BREAKING_POLICY {}'),
      { timeout: 3000 },
    );
  });

  test('the saved confirmation being edited is described from what is saved', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Edit the award confirmation' }));
    const editor = screen.getByRole('group', { name: 'Award confirmation' });

    expect(
      await within(editor).findByRole('status', { name: PLATFORM_DESCRIPTION }),
    ).toHaveTextContent(
      'Platform: AWARD_CONFIRMATION_POLICY {"confirmWithin":"PT24H","onLapse":"FAIL"}',
    );
  });

  test('the tie rule being changed is described as it is chosen in the editor', async () => {
    const { user } = showScreen(SET);

    await user.click(await screen.findByRole('button', { name: 'Change the tie rule' }));
    const editor = screen.getByRole('group', { name: 'Tie rule' });
    expect(
      await within(editor).findByRole('status', { name: PLATFORM_DESCRIPTION }),
    ).toHaveTextContent('Platform: EARLIEST_OFFER_TIE_BREAKING_POLICY {}');

    await user.click(within(editor).getByRole('radio', { name: /^Random/ }));

    await waitFor(
      () => expect(saidIn(editor)).toContain('Platform: RANDOM_TIE_BREAKING_POLICY {}'),
      { timeout: 3000 },
    );
  });
});

describe('the platform’s description of a step after the award', () => {
  const describedIn = (place: HTMLElement) =>
    within(place).queryByRole('status', { name: PLATFORM_DESCRIPTION });

  test('is shown while the step is filled in, for the step as it would be saved in this phase', async () => {
    const { user } = showScreen();
    await screen.findByRole('region', { name: 'Winner' });

    const bank = await openNewStep(user, 'Bank details');
    // Mandatory and without a deadline, the step can't be saved: nothing is asked.
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(previewStep).not.toHaveBeenCalled();

    setLength('Deadline', '48');

    await waitFor(
      () =>
        expect(describedIn(bank)).toHaveTextContent(
          /Platform: BANK_DETAIL_FORM_STEP \{.*"mandatory":true,"deadline":"PT48H"/,
        ),
      { timeout: 3000 },
    );
    expect(describedIn(bank)).toHaveTextContent('Due PT48H');
    expect(previewStep).toHaveBeenLastCalledWith(
      expect.anything(),
      'a1',
      expect.objectContaining({ type: 'BANK_DETAIL_FORM_STEP', phase: 'POST_AUCTION' }),
    );
  });
});
