import {
  addPolicy,
  addPriceRule,
  changeProtocol,
  deletePolicy,
  deletePriceRule,
  getAuction,
  getSetupSummary,
  previewPolicy,
  listChoices,
  listCurrencies,
  listRoundingModes,
  listTimeZones,
  setOfferRules,
  updatePolicy,
  type Auction,
  type ChoiceList,
} from '@oxneer/api';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, useAuctionSetup } from '../../../../_context';
import { OfferRulesFormProvider } from '../../../../_context/OfferRulesFormContext';
import type { SelfSavingScreen } from '../../../../_hooks/useWizardFrame';
import { initialWizardState } from '../../../../_lib/wizard/types';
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
} from '../../../../testing/auction-testing';
import { Step2OfferRules } from '../Step2OfferRules';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  previewPolicy: jest.fn(),
  listChoices: jest.fn(),
  listCurrencies: jest.fn(),
  listRoundingModes: jest.fn(),
  listTimeZones: jest.fn(),
  setOfferRules: jest.fn(),
  changeProtocol: jest.fn(),
  updatePolicy: jest.fn(),
  addPriceRule: jest.fn(),
  deletePriceRule: jest.fn(),
  addPolicy: jest.fn(),
  deletePolicy: jest.fn(),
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

const firstSave = jest.mocked(setOfferRules);
const protocolChange = jest.mocked(changeProtocol);
const ruleChange = jest.mocked(updatePolicy);
const ruleAdd = jest.mocked(addPriceRule);
const ruleDelete = jest.mocked(deletePriceRule);
const policyAdd = jest.mocked(addPolicy);
const policyDelete = jest.mocked(deletePolicy);

// As the backend's model lists answer them.
const CHOICES: Partial<Record<ChoiceList, { name: string; label: string }[]>> = {
  offerVisibilities: [
    {
      name: 'FULL',
      label:
        "Every participant's best offer with its rank; afterwards also the winning price and the winner",
    },
    { name: 'PRICE', label: 'Nothing of other offers; afterwards the winning price' },
    { name: 'RANK', label: "Only the participant's own rank; never the winning price" },
    { name: 'HIDDEN', label: 'Nothing of other offers; afterwards only whether they won' },
  ],
  participantVisibilities: [
    { name: 'PUBLIC', label: 'Real name and picture' },
    { name: 'ALIAS', label: 'Alias and avatar only' },
    { name: 'HIDDEN', label: 'Nothing of who the others are' },
  ],
  clockFormats: [
    {
      name: 'FIRST_ACCEPTANCE',
      label: "The price moves in the participants' favour; the first to accept it wins",
    },
    {
      name: 'LAST_REMAINING',
      label: 'The price moves against the participants; the last one still in wins',
    },
  ],
  clockThresholdActions: [
    { name: 'HOLD', label: 'The price holds at the threshold until the scheduled end' },
    { name: 'CLOSE', label: 'The round closes once the threshold price has stood for one tick' },
  ],
};

const IDENTITY_ONLY_WITH_FULL =
  'participantVisibility can be PUBLIC or ALIAS only with offerVisibility FULL, the only one that shows other participants: with any other offerVisibility send HIDDEN';

const DRAFT: Auction = { ...auctionIn('DRAFT'), id: 'a1', updateAllowed: true };
const WITH_RULES: Auction = {
  ...DRAFT,
  protocol: {
    mechanism: { OPEN: 'Open offers, each beating the standing price' },
    participantVisibility: { ALIAS: 'Alias and avatar only' },
    offerVisibility: {
      FULL: "Every participant's best offer with its rank; afterwards also the winning price and the winner",
    },
  },
  policies: [
    {
      id: 'p-prog',
      type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
      policies: [
        {
          id: 'p-1',
          order: 1,
          type: { STEP_BASED_OFFER_PRICE_POLICY: 'Step Based Offer Price Policy' },
          windowDuration: 'PT30M',
          steps: [1, 2, 5],
          value: 1000,
        },
        {
          id: 'p-2',
          order: 2,
          type: {
            FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'Fixed Percentage Based Offer Price Policy',
          },
          windowDuration: 'PT0S',
          value: 2,
        },
      ],
    },
  ] as Auction['policies'],
};

function Screen() {
  const setup = useAuctionSetup();
  return (
    <OfferRulesFormProvider setup={setup}>
      <Step2OfferRules schedule={initialWizardState.schedule} currencyUnit="INR" />
    </OfferRulesFormProvider>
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
  return { user: userEvent.setup() };
}

/** What the footer's "Save & continue" does: asks the screen to save itself. */
async function saveAndContinue(): Promise<boolean> {
  let saved = false;
  await act(async () => {
    saved = (await wizard.screens.get(2)?.save()) ?? false;
  });
  return saved;
}

const group = (name: string) => screen.findByRole('radiogroup', { name });
const chosenIn = async (name: string) =>
  within(await group(name)).getByRole('radio', { checked: true });

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(previewPolicy).mockImplementation(describedByItsValues);
  wizard.screens.clear();
  wizard.unsaved.clear();
  jest.mocked(listChoices).mockImplementation(async (_api, list) => CHOICES[list] ?? []);
  jest.mocked(listCurrencies).mockResolvedValue([]);
  jest.mocked(listTimeZones).mockResolvedValue([]);
  jest.mocked(listRoundingModes).mockResolvedValue([]);
  firstSave.mockResolvedValue({ id: 'a1', etag: '"2"' });
  protocolChange.mockResolvedValue({ etag: '"2"' });
  ruleChange.mockResolvedValue({ etag: '"2"' });
  ruleAdd.mockResolvedValue({ id: 'p-new', etag: '"2"' });
  ruleDelete.mockResolvedValue({ etag: '"2"' });
  policyAdd.mockResolvedValue({ id: 'p-added', etag: '"2"' });
  policyDelete.mockResolvedValue({ etag: '"2"' });
});

describe('offer rules that are not set yet', () => {
  test('start as an open auction with full offers and aliases, each choice in the platform’s words', async () => {
    showScreen();

    expect(await chosenIn('Mechanism')).toHaveAccessibleName(/^Open/);
    expect(await chosenIn('Offer visibility')).toHaveAccessibleName(/^Full/);
    expect(await chosenIn('How the others are shown')).toHaveAccessibleName(/^Alias/);
    const offers = within(await group('Offer visibility'));
    expect(offers.getAllByRole('radio')).toHaveLength(4);
    expect(
      offers.getByRole('radio', {
        name: /^Price.*Nothing of other offers; afterwards the winning price/,
      }),
    ).toBeInTheDocument();
  });

  test('without full offers nobody is shown: the choice is not offered, with the reason, and Hidden is sent', async () => {
    const { user } = showScreen();

    await user.click(within(await group('Offer visibility')).getByRole('radio', { name: /^Rank/ }));

    expect(
      screen.queryByRole('radiogroup', { name: 'How the others are shown' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Only full offers ever show the other participants/),
    ).toBeInTheDocument();

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      expect.objectContaining({
        protocol: { mechanism: 'OPEN', offerVisibility: 'RANK', participantVisibility: 'HIDDEN' },
      }),
      '"1"',
    );
  });

  test('back on full offers, the way the others are shown is the one chosen before', async () => {
    const { user } = showScreen();
    await user.click(
      within(await group('How the others are shown')).getByRole('radio', { name: /^Public/ }),
    );

    await user.click(
      within(await group('Offer visibility')).getByRole('radio', { name: /^Price/ }),
    );
    await user.click(within(await group('Offer visibility')).getByRole('radio', { name: /^Full/ }));

    expect(await chosenIn('How the others are shown')).toHaveAccessibleName(/^Public/);
  });

  test('are set by one save: the protocol with the price rules, sent with the wizard’s version', async () => {
    showScreen();
    await group('Offer visibility');

    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledTimes(1);
    const [, auctionId, rules, ifMatch] = firstSave.mock.calls[0]!;
    expect(auctionId).toBe('a1');
    expect(ifMatch).toBe('"1"');
    expect(rules.protocol).toEqual({
      mechanism: 'OPEN',
      offerVisibility: 'FULL',
      participantVisibility: 'ALIAS',
    });
    expect(rules.priceProgressionPolicy?.policies).toEqual([
      expect.objectContaining({
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT0S',
        value: 1000,
      }),
    ]);
    expect(protocolChange).not.toHaveBeenCalled();
  });

  test('once the auction is read back, its rules are the ones it holds, not the ones this save sent', async () => {
    showScreen();
    await group('Offer visibility');
    // Read after the save: sealed meanwhile, its price rules deleted.
    jest.mocked(getAuction).mockResolvedValue({
      data: {
        ...DRAFT,
        protocol: {
          mechanism: { SEALED: 'One sealed offer each' },
          participantVisibility: { HIDDEN: 'Nothing of who the others are' },
          offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
        },
        policies: [],
      } as Auction,
      etag: '"2"',
    });

    expect(await saveAndContinue()).toBe(true);

    // Until the read arrives the rules this save sent are listed; then the auction's own, none.
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Price rules' })).not.toBeInTheDocument(),
    );
  });

  test('a price rule that does not hold is said at the rules, and nothing is sent', async () => {
    const { user } = showScreen();
    const step = await screen.findByLabelText('One step');
    await user.clear(step);

    expect(await saveAndContinue()).toBe(false);

    expect(
      await screen.findByText('Rule 1: give a step or a percentage above zero.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a pair the backend refuses is said where the others are shown, in its sentence', async () => {
    firstSave.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: IDENTITY_ONLY_WITH_FULL,
          details: 'Invalid value for property protocol.identityShownOnlyWithFullOffers',
        },
      ]),
    );
    showScreen();
    await group('Offer visibility');

    expect(await saveAndContinue()).toBe(false);

    expect(await screen.findByText(IDENTITY_ONLY_WITH_FULL)).toBeInTheDocument();
  });

  test('rules that run longer than the auction are said at the rules, in the backend’s sentence', async () => {
    const tooLong =
      'The price rule policies before the last one run 1 Hour 30 Minutes, but the auction runs 1 Hour';
    firstSave.mockRejectedValue(refused(409, 'price-rule-policies-exceed-schedule', tooLong));
    showScreen();
    await group('Offer visibility');

    expect(await saveAndContinue()).toBe(false);

    expect(await screen.findByText(tooLong)).toBeInTheDocument();
  });

  test('the wizard is told while something is not saved, and no longer after the save', async () => {
    const { user } = showScreen();
    await waitFor(() => expect(wizard.unsaved.get(2)).toBe(false));

    await user.click(
      within(await group('Offer visibility')).getByRole('radio', { name: /^Price/ }),
    );
    await waitFor(() => expect(wizard.unsaved.get(2)).toBe(true));

    await saveAndContinue();
    await waitFor(() => expect(wizard.unsaved.get(2)).toBe(false));
  });
});

describe('the price rules of an open auction, before the first save', () => {
  const rule = (number: number) => within(screen.getByRole('group', { name: `Rule ${number}` }));
  const sentRules = () => firstSave.mock.calls[0]![2].priceProgressionPolicy?.policies ?? [];

  async function chooseKind(
    user: ReturnType<typeof userEvent.setup>,
    number: number,
    kind: string,
  ) {
    const kinds = rule(number).getByRole('radiogroup', {
      name: `Rule ${number} moves the price by`,
    });
    await user.click(within(kinds).getByRole('radio', { name: kind }));
  }

  async function type(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, text: string) {
    await user.clear(field);
    await user.type(field, text);
  }

  test('a fixed percentage takes a jump guard, sent with its largest move alone', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');

    await chooseKind(user, 1, 'Fixed %');
    await type(user, rule(1).getByLabelText('Percentage'), '2');
    expect(rule(1).queryByLabelText('Jump guard max')).not.toBeInTheDocument();
    await user.click(rule(1).getByRole('switch', { name: 'Jump guard' }));
    await type(user, rule(1).getByLabelText('Jump guard max'), '2000');

    expect(await saveAndContinue()).toBe(true);
    expect(sentRules()).toEqual([
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT0S',
        value: 2,
        jumpGuard: { max: 2000 },
      },
    ]);
  });

  test('the three kinds are sent in the order they are listed, only the last until the close', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));

    await chooseKind(user, 2, 'Fixed %');
    await type(user, rule(2).getByLabelText('Percentage'), '2');
    await type(user, rule(2).getByLabelText('Hours'), '1');
    await type(user, rule(2).getByLabelText('Minutes'), '0');
    await chooseKind(user, 3, '% range');
    await type(user, rule(3).getByLabelText('From'), '2');
    await type(user, rule(3).getByLabelText('To'), '5');
    await user.click(rule(3).getByRole('switch', { name: 'Jump guard' }));
    await type(user, rule(3).getByLabelText('Jump guard min'), '500');
    await type(user, rule(3).getByLabelText('Jump guard max'), '3000');
    expect(rule(3).getByText('Until the close')).toBeInTheDocument();

    expect(await saveAndContinue()).toBe(true);
    expect(sentRules()).toEqual([
      expect.objectContaining({
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT30M',
        value: 1000,
      }),
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 2,
        windowDuration: 'PT1H',
        value: 2,
      },
      {
        type: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
        order: 3,
        windowDuration: 'PT0S',
        min: 2,
        max: 5,
        jumpGuard: { min: 500, max: 3000 },
      },
    ]);
  });

  test('a range’s jump guard needs both ends: said at the rules, in the backend’s words, and nothing is sent', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await chooseKind(user, 1, '% range');
    await type(user, rule(1).getByLabelText('From'), '2');
    await type(user, rule(1).getByLabelText('To'), '5');
    await user.click(rule(1).getByRole('switch', { name: 'Jump guard' }));
    await type(user, rule(1).getByLabelText('Jump guard max'), '3000');

    expect(await saveAndContinue()).toBe(false);

    expect(
      await screen.findByText('Rule 1: Jump guard min is required for a percentage range.'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a jump guard switched off again is not sent', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await chooseKind(user, 1, 'Fixed %');
    await type(user, rule(1).getByLabelText('Percentage'), '2');
    await user.click(rule(1).getByRole('switch', { name: 'Jump guard' }));
    await type(user, rule(1).getByLabelText('Jump guard max'), '2000');
    await user.click(rule(1).getByRole('switch', { name: 'Jump guard' }));

    expect(await saveAndContinue()).toBe(true);
    expect(sentRules()[0]).not.toHaveProperty('jumpGuard');
  });

  test('the multiples of a step are switched off and on one by one', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    const multiples = rule(1).getByRole('group', { name: 'Rule 1: multiples of the step' });
    expect(within(multiples).getByRole('button', { name: '×5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(multiples).getByRole('button', { name: '×5' }));
    await user.click(within(multiples).getByRole('button', { name: '×4' }));

    expect(await saveAndContinue()).toBe(true);
    expect(sentRules()[0]).toMatchObject({ steps: [1, 2, 3, 4, 10] });
  });

  test('the rules are moved and removed, each with its values; a rule moved from the end gets a length', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));
    await chooseKind(user, 2, 'Fixed %');
    await type(user, rule(2).getByLabelText('Percentage'), '3');
    expect(rule(2).getByText('Until the close')).toBeInTheDocument();

    await user.click(rule(2).getByRole('button', { name: 'Move rule 2 earlier' }));
    expect(rule(1).getByLabelText('Percentage')).toHaveDisplayValue('3');
    expect(rule(1).getByLabelText('Minutes')).toHaveDisplayValue('30');

    await user.click(rule(1).getByRole('button', { name: 'Remove rule 1' }));
    expect(screen.queryByRole('group', { name: 'Rule 2' })).not.toBeInTheDocument();
    expect(rule(1).getByRole('button', { name: 'Remove rule 1' })).toBeDisabled();
  });
});

describe('offer rules that are set', () => {
  test('show what is saved: the protocol chosen, the price rules listed in their order', async () => {
    showScreen(WITH_RULES);

    expect(await chosenIn('Offer visibility')).toHaveAccessibleName(/^Full/);
    expect(await chosenIn('How the others are shown')).toHaveAccessibleName(/^Alias/);
    const rules = within(screen.getByRole('list', { name: 'Price rules' })).getAllByRole(
      'listitem',
    );
    // Each rule in the platform's line, under the id of the rule itself.
    await waitFor(() =>
      expect(rules.map((rule) => rule.textContent)).toEqual([
        `Rule 1${savedLineOf('p-1')}`,
        `Rule 2${savedLineOf('p-2')}`,
      ]),
    );
  });

  test('a changed protocol is sent whole, alone, and never as a first save', async () => {
    const { user } = showScreen(WITH_RULES);
    await user.click(
      within(await group('Offer visibility')).getByRole('radio', { name: /^Hidden/ }),
    );

    expect(await saveAndContinue()).toBe(true);

    expect(protocolChange).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { mechanism: 'OPEN', offerVisibility: 'HIDDEN', participantVisibility: 'HIDDEN' },
      '"1"',
    );
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('nothing changed: the wizard goes on, and nothing is sent', async () => {
    showScreen(WITH_RULES);
    await group('Offer visibility');

    expect(await saveAndContinue()).toBe(true);

    expect(protocolChange).not.toHaveBeenCalled();
    expect(firstSave).not.toHaveBeenCalled();
  });
});

describe('the price rules of a saved auction, one at a time', () => {
  const editor = (name: string) => within(screen.getByRole('group', { name }));
  const button = (name: string) => screen.findByRole('button', { name });

  async function type(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, text: string) {
    await user.clear(field);
    await user.type(field, text);
  }

  test('a rule is changed under its own id, sent whole with its place and the wizard’s version', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Edit rule 1'));
    // A rule keeps its kind: the choice is not offered, with the way to another one.
    expect(editor('Rule 1').queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(editor('Rule 1').getByText(/delete it and add a new one/)).toBeInTheDocument();
    await type(user, editor('Rule 1').getByLabelText('One step'), '750');
    await user.click(editor('Rule 1').getByRole('button', { name: 'Save rule' }));

    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'p-1',
        {
          type: 'STEP_BASED_OFFER_PRICE_POLICY',
          order: 1,
          windowDuration: 'PT30M',
          value: 750,
          steps: [1, 2, 5],
        },
        '"1"',
      ),
    );
    expect(await button('Edit rule 1')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Rule 1' })).not.toBeInTheDocument();
  });

  test('the last rule has no length to give: it is sent until the close', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Edit rule 2'));
    expect(editor('Rule 2').queryByLabelText('Minutes')).not.toBeInTheDocument();
    await type(user, editor('Rule 2').getByLabelText('Percentage'), '3');
    await user.click(editor('Rule 2').getByRole('button', { name: 'Save rule' }));

    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'p-2',
        {
          type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
          order: 2,
          windowDuration: 'PT0S',
          value: 3,
        },
        '"1"',
      ),
    );
  });

  test('a rule that does not hold is said in its editor, and nothing is sent', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Edit rule 1'));
    await user.clear(editor('Rule 1').getByLabelText('One step'));
    await user.click(editor('Rule 1').getByRole('button', { name: 'Save rule' }));

    expect(
      await editor('Rule 1').findByText('Rule 1: give a step or a percentage above zero.'),
    ).toBeInTheDocument();
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('a refused change is said in the editor in the backend’s sentence, and what was typed stays', async () => {
    const tooLong =
      'The price rule policies before the last one run 3 Hours, but the auction runs 2 Hours';
    ruleChange.mockRejectedValue(refused(409, 'price-rule-policies-exceed-schedule', tooLong));
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Edit rule 1'));
    await type(user, editor('Rule 1').getByLabelText('Hours'), '3');
    await user.click(editor('Rule 1').getByRole('button', { name: 'Save rule' }));

    expect(await editor('Rule 1').findByText(tooLong)).toBeInTheDocument();
    expect(editor('Rule 1').getByLabelText('Hours')).toHaveValue(3);
  });

  test('an edit that is cancelled sends nothing and shows the saved rule again', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Edit rule 1'));
    await type(user, editor('Rule 1').getByLabelText('One step'), '5');
    await user.click(editor('Rule 1').getByRole('button', { name: 'Cancel' }));

    expect(ruleChange).not.toHaveBeenCalled();
    expect(await button('Edit rule 1')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Price rules' })).toHaveTextContent(savedLineOf('p-1'));
  });

  test('a rule is added before the last, with the place it takes', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Add a rule'));
    const added = editor('New rule');
    await user.click(added.getByRole('radio', { name: 'Fixed %' }));
    await type(user, added.getByLabelText('Percentage'), '3');
    await type(user, added.getByLabelText('Minutes'), '20');
    expect(added.getByRole('combobox', { name: 'Where it runs' })).toHaveTextContent(
      'Before rule 2, the last',
    );
    await user.click(added.getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(ruleAdd).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog', {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 2,
        windowDuration: 'PT20M',
        value: 3,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'New rule' })).not.toBeInTheDocument(),
    );
  });

  test('a new rule can go before an earlier one', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Add a rule'));
    await user.click(editor('New rule').getByRole('combobox', { name: 'Where it runs' }));
    await user.click(await screen.findByRole('option', { name: 'Before rule 1' }));
    await user.click(editor('New rule').getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(ruleAdd).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'p-prog',
        expect.objectContaining({ order: 1, windowDuration: 'PT30M' }),
      ),
    );
  });

  test('a rule is deleted after the question, named under its progression', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Delete rule 1'));
    const question = within(await screen.findByRole('alertdialog'));
    expect(question.getByText('Delete rule 1?')).toBeInTheDocument();
    expect(ruleDelete).not.toHaveBeenCalled();
    await user.click(question.getByRole('button', { name: 'Delete rule' }));

    await waitFor(() =>
      expect(ruleDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog', 'p-1'),
    );
  });

  test('deleting the last rule says which one runs until the close afterwards', async () => {
    const { user } = showScreen(WITH_RULES);

    await user.click(await button('Delete rule 2'));

    expect(
      within(await screen.findByRole('alertdialog')).getByText(/Rule 1 then runs until the close/),
    ).toBeInTheDocument();
  });

  test('the only rule cannot be deleted', async () => {
    const [progression] = WITH_RULES.policies as unknown as { policies: unknown[] }[];
    const oneRule = {
      ...WITH_RULES,
      policies: [{ ...progression, policies: progression!.policies.slice(1) }],
    } as Auction;
    showScreen(oneRule);

    expect(await button('Delete rule 1')).toBeDisabled();
  });

  test('a published auction shows its rules and offers no change of them', async () => {
    showScreen({ ...WITH_RULES, updateAllowed: false });

    expect(await screen.findByRole('list', { name: 'Price rules' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit rule 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete rule 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a rule' })).not.toBeInTheDocument();
  });
});

describe('a clocked auction', () => {
  const CLOCK_PROTOCOL = {
    mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  };
  const clockRuleSaved = {
    id: 'c-1',
    name: 'Clock rule 1',
    order: 1,
    type: { CLOCK_BASED_PRICE_CHANGE_POLICY: 'Clock Based Price Change Policy' },
    windowDuration: 'PT0S',
    basis: 'AMOUNT_BASED',
    value: 500,
    duration: 'PT10M',
    thresholdPrice: 8000,
  };
  const savedClock = (protocol: object): Auction =>
    ({
      ...DRAFT,
      direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
      protocol: { ...CLOCK_PROTOCOL, ...protocol },
      policies: [
        {
          id: 'p-prog',
          type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
          policies: [clockRuleSaved],
        },
      ],
    }) as unknown as Auction;
  const FIRST_ACCEPTANCE = savedClock({
    format: {
      FIRST_ACCEPTANCE: "The price moves in the participants' favour; the first to accept it wins",
    },
    onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
  });
  const LAST_REMAINING = savedClock({
    format: {
      LAST_REMAINING: 'The price moves against the participants; the last one still in wins',
    },
    responseTime: 'PT1M30S',
  });

  const rule = (number: number) => screen.getByRole('group', { name: `Rule ${number}` });
  const sentProtocol = () => firstSave.mock.calls[0]![2].protocol;

  async function chooseClocked(user: ReturnType<typeof userEvent.setup>) {
    await user.click(within(await group('Mechanism')).getByRole('radio', { name: /^Clocked/ }));
  }

  /** The least a clock rule needs: what it moves by and where it stops. */
  async function fillRule(user: ReturnType<typeof userEvent.setup>, change: string, stop: string) {
    await user.type(within(rule(1)).getByLabelText(/^(Drops|Rises) by$/), change);
    await user.type(within(rule(1)).getByLabelText(/^(Floor|Ceiling) price$/), stop);
  }

  test('asks for its format, in the platform’s words, and says which way the price moves', async () => {
    const { user } = showScreen();
    await chooseClocked(user);

    expect(await chosenIn('Clock format')).toHaveAccessibleName(/^First acceptance/);
    expect(
      within(await group('Clock format')).getByRole('radio', {
        name: /^Last remaining.*The price moves against the participants; the last one still in wins/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/the price falls to a floor/)).toBeInTheDocument();
    // An open auction's price rules are not asked of a clock.
    expect(screen.queryByText(/must beat the standing price/)).not.toBeInTheDocument();
  });

  test('a first acceptance clock is set with what happens at the floor and its clock rule', async () => {
    const { user } = showScreen();
    await chooseClocked(user);

    expect(await chosenIn('At the floor')).toHaveAccessibleName(/^Hold/);
    expect(screen.queryByLabelText('Response time, seconds')).not.toBeInTheDocument();
    await fillRule(user, '500', '8000');
    expect(
      within(rule(1)).getByText(
        /Drops INR 500 every 10 minutes, down to a floor of INR 8,000, until the close/,
      ),
    ).toBeInTheDocument();

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave).toHaveBeenCalledWith(
      {},
      'a1',
      {
        protocol: {
          mechanism: 'CLOCKED',
          format: 'FIRST_ACCEPTANCE',
          onThreshold: 'HOLD',
          offerVisibility: 'FULL',
          participantVisibility: 'ALIAS',
        },
        priceProgressionPolicy: {
          type: 'PRICE_PROGRESSION_POLICY',
          name: 'Clock',
          policies: [
            {
              type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
              name: 'Clock rule 1',
              order: 1,
              windowDuration: 'PT0S',
              basis: 'AMOUNT_BASED',
              value: 500,
              duration: 'PT10M',
              thresholdPrice: 8000,
            },
          ],
        },
      },
      '"1"',
    );
  });

  test('a last remaining clock is set with its response time, and the price rises to a ceiling', async () => {
    const { user } = showScreen();
    await chooseClocked(user);
    await user.click(
      within(await group('Clock format')).getByRole('radio', { name: /^Last remaining/ }),
    );

    expect(screen.getByText(/the price rises to a ceiling/)).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: /^At the/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Response time, minutes')).toHaveValue(1);
    expect(screen.getByText(/At least 15 seconds/)).toBeInTheDocument();
    await fillRule(user, '500', '12000');
    await user.clear(screen.getByLabelText('Response time, minutes'));
    await user.type(screen.getByLabelText('Response time, seconds'), '45');

    expect(await saveAndContinue()).toBe(true);
    expect(sentProtocol()).toEqual({
      mechanism: 'CLOCKED',
      format: 'LAST_REMAINING',
      responseTime: 'PT45S',
      offerVisibility: 'FULL',
      participantVisibility: 'ALIAS',
    });
  });

  test('a response time under fifteen seconds is said at its row, and nothing is sent', async () => {
    const { user } = showScreen();
    await chooseClocked(user);
    await user.click(
      within(await group('Clock format')).getByRole('radio', { name: /^Last remaining/ }),
    );
    await fillRule(user, '500', '12000');
    await user.clear(screen.getByLabelText('Response time, minutes'));
    await user.type(screen.getByLabelText('Response time, seconds'), '10');

    expect(await saveAndContinue()).toBe(false);
    expect(
      await screen.findByText('The response time of a clock must be at least 15 seconds'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('the tick shows its minimum, and one under five seconds is said at the rules', async () => {
    const { user } = showScreen();
    await chooseClocked(user);
    await fillRule(user, '500', '8000');

    expect(within(rule(1)).getByText(/At least 5 seconds/)).toBeInTheDocument();
    await user.clear(within(rule(1)).getByLabelText('Every, minutes'));
    await user.type(within(rule(1)).getByLabelText('Every, seconds'), '3');

    expect(await saveAndContinue()).toBe(false);
    expect(
      await screen.findByText(
        'Rule 1: the price must stand for at least 5 seconds between two ticks.',
      ),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('a rule moves the price by a percentage, and a second rule gives the first a length', async () => {
    const { user } = showScreen();
    await chooseClocked(user);
    await fillRule(user, '500', '8000');
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));
    await user.click(within(rule(2)).getByRole('radio', { name: 'Percentage' }));
    await user.type(within(rule(2)).getByLabelText('Drops by'), '2');
    await user.type(within(rule(2)).getByLabelText('Floor price'), '6000');

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]![2].priceProgressionPolicy?.policies).toEqual([
      expect.objectContaining({ name: 'Clock rule 1', order: 1, windowDuration: 'PT30M' }),
      expect.objectContaining({
        name: 'Clock rule 2',
        order: 2,
        windowDuration: 'PT0S',
        basis: 'PERCENTAGE_BASED',
        value: 2,
        thresholdPrice: 6000,
      }),
    ]);
  });

  test('what the backend refuses of a clock rule is said at the clock rules, with what was typed kept', async () => {
    const detail =
      'The amount ₹500.005 of Clock rule 1 has more decimals than the currency allows (2)';
    firstSave.mockRejectedValue(refused(409, 'policy-amount-too-precise', detail));
    const { user } = showScreen();
    await chooseClocked(user);
    await fillRule(user, '500.005', '8000');

    expect(await saveAndContinue()).toBe(false);
    expect(await screen.findByText(detail)).toBeInTheDocument();
    expect(within(rule(1)).getByLabelText('Drops by')).toHaveValue(500.005);
  });

  test('in a purchase a first acceptance clock rises to a ceiling', async () => {
    const { user } = showScreen({
      ...DRAFT,
      direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
    } as unknown as Auction);
    await chooseClocked(user);

    expect(await screen.findByText(/the price rises to a ceiling/)).toBeInTheDocument();
    expect(await group('At the ceiling')).toBeInTheDocument();
    expect(within(rule(1)).getByLabelText('Rises by')).toBeInTheDocument();
    expect(within(rule(1)).getByLabelText('Ceiling price')).toBeInTheDocument();
  });

  test('a saved first acceptance clock shows its setting and its rules in the platform’s lines, and changes the setting inside the protocol', async () => {
    const { user } = showScreen(FIRST_ACCEPTANCE);

    expect(await chosenIn('Clock format')).toHaveAccessibleName(/^First acceptance/);
    expect(await chosenIn('At the floor')).toHaveAccessibleName(/^Hold/);
    const rules = within(screen.getByRole('list', { name: 'Clock rules' }));
    await waitFor(() => expect(rules.getByRole('listitem')).toHaveTextContent(savedLineOf('c-1')));

    await user.click(within(await group('At the floor')).getByRole('radio', { name: /^Close/ }));
    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).not.toHaveBeenCalled();
    expect(protocolChange).toHaveBeenCalledWith(
      {},
      'a1',
      {
        mechanism: 'CLOCKED',
        format: 'FIRST_ACCEPTANCE',
        onThreshold: 'CLOSE',
        offerVisibility: 'RANK',
        participantVisibility: 'HIDDEN',
      },
      '"1"',
    );
  });

  test('a saved last remaining clock shows its response time, and a shorter one than fifteen seconds is not sent', async () => {
    const { user } = showScreen(LAST_REMAINING);

    expect(await chosenIn('Clock format')).toHaveAccessibleName(/^Last remaining/);
    expect(screen.getByLabelText('Response time, minutes')).toHaveValue(1);
    expect(screen.getByLabelText('Response time, seconds')).toHaveValue(30);
    await waitFor(() =>
      expect(screen.getByRole('list', { name: 'Clock rules' })).toHaveTextContent(
        savedLineOf('c-1'),
      ),
    );

    await user.clear(screen.getByLabelText('Response time, minutes'));
    await user.clear(screen.getByLabelText('Response time, seconds'));
    await user.type(screen.getByLabelText('Response time, seconds'), '10');
    expect(await saveAndContinue()).toBe(false);
    expect(protocolChange).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Response time, seconds'));
    await user.type(screen.getByLabelText('Response time, seconds'), '20');
    expect(await saveAndContinue()).toBe(true);
    expect(protocolChange.mock.calls[0]![2]).toEqual(
      expect.objectContaining({ format: 'LAST_REMAINING', responseTime: 'PT20S' }),
    );
  });
});

describe('the clock rules of a saved auction, one at a time', () => {
  const clockRuleSaved = (number: number, patch: object) => ({
    id: `c-${number}`,
    name: `Clock rule ${number}`,
    order: number,
    type: { CLOCK_BASED_PRICE_CHANGE_POLICY: 'Clock Based Price Change Policy' },
    windowDuration: 'PT0S',
    basis: 'AMOUNT_BASED',
    value: 500,
    duration: 'PT10M',
    thresholdPrice: 8000,
    ...patch,
  });
  const CLOCK_PROTOCOL = {
    mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
    format: {
      FIRST_ACCEPTANCE: "The price moves in the participants' favour; the first to accept it wins",
    },
    onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  };
  const OPEN_PROTOCOL = {
    mechanism: { OPEN: 'Open offers, each beating the standing price' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  };
  const withClockRules = (protocol: object, rules: object[]): Auction =>
    ({
      ...DRAFT,
      direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
      protocol,
      policies: [
        {
          id: 'p-prog',
          type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
          policies: rules,
        },
      ],
    }) as unknown as Auction;
  const TWO_CLOCK_RULES = [
    clockRuleSaved(1, { windowDuration: 'PT30M' }),
    clockRuleSaved(2, {
      basis: 'PERCENTAGE_BASED',
      value: 2,
      duration: 'PT5M',
      thresholdPrice: 6000,
    }),
  ];
  const CLOCK = withClockRules(CLOCK_PROTOCOL, TWO_CLOCK_RULES);

  const editor = (name: string) => within(screen.getByRole('group', { name }));
  const button = (name: string) => screen.findByRole('button', { name });

  async function type(user: ReturnType<typeof userEvent.setup>, field: HTMLElement, text: string) {
    await user.clear(field);
    await user.type(field, text);
  }

  test('a clock rule is changed under its own id, sent whole with its name and its place', async () => {
    const { user } = showScreen(CLOCK);

    await user.click(await button('Edit rule 1'));
    // What a clock rule moves by can change: it stays a clock rule.
    expect(editor('Rule 1').getByRole('radio', { name: 'Percentage' })).toBeInTheDocument();
    expect(editor('Rule 1').queryByText(/delete it and add a new one/)).not.toBeInTheDocument();
    await type(user, editor('Rule 1').getByLabelText('Drops by'), '250');
    await user.click(editor('Rule 1').getByRole('button', { name: 'Save rule' }));

    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'c-1',
        {
          type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
          name: 'Clock rule 1',
          order: 1,
          windowDuration: 'PT30M',
          basis: 'AMOUNT_BASED',
          value: 250,
          duration: 'PT10M',
          thresholdPrice: 8000,
        },
        '"1"',
      ),
    );
    expect(ruleChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('group', { name: 'Rule 1' })).not.toBeInTheDocument();
  });

  test('a tick under five seconds is said in the editor, and nothing is sent', async () => {
    const { user } = showScreen(CLOCK);

    await user.click(await button('Edit rule 2'));
    await user.clear(editor('Rule 2').getByLabelText('Every, minutes'));
    await user.type(editor('Rule 2').getByLabelText('Every, seconds'), '3');
    await user.click(editor('Rule 2').getByRole('button', { name: 'Save rule' }));

    expect(
      await editor('Rule 2').findByText(
        'Rule 2: the price must stand for at least 5 seconds between two ticks.',
      ),
    ).toBeInTheDocument();
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('a new clock rule goes before the last, and the rule behind it is renamed to its new place', async () => {
    const { user } = showScreen(CLOCK);

    await user.click(await button('Add a rule'));
    expect(editor('New rule').getByRole('combobox', { name: 'Where it runs' })).toHaveTextContent(
      'Before rule 2, the last',
    );
    await user.type(editor('New rule').getByLabelText('Drops by'), '300');
    await user.type(editor('New rule').getByLabelText('Floor price'), '7000');
    await user.click(editor('New rule').getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(ruleAdd).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog', {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 2',
        order: 2,
        windowDuration: 'PT30M',
        basis: 'AMOUNT_BASED',
        value: 300,
        duration: 'PT10M',
        thresholdPrice: 7000,
      }),
    );
    // The old rule 2 is the third now: the backend calls it by its name.
    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'c-2',
        expect.objectContaining({
          name: 'Clock rule 3',
          order: 3,
          windowDuration: 'PT0S',
          basis: 'PERCENTAGE_BASED',
          value: 2,
        }),
        '"2"',
      ),
    );
    expect(ruleChange).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'New rule' })).not.toBeInTheDocument(),
    );
  });

  test('a deleted clock rule closes the gap, and the rule behind it is renamed', async () => {
    const { user } = showScreen(CLOCK);

    await screen.findAllByText(savedLineOf('c-1'));
    await user.click(await button('Delete rule 1'));
    const question = within(await screen.findByRole('alertdialog'));
    expect(question.getByText('Delete rule 1?')).toBeInTheDocument();
    // The question says the rule in the platform's line, then what becomes of the others.
    expect(question.getByText(new RegExp(`^${savedLineOf('c-1')}\\. `))).toBeInTheDocument();
    await user.click(question.getByRole('button', { name: 'Delete rule' }));

    await waitFor(() =>
      expect(ruleDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog', 'c-1'),
    );
    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'c-2',
        expect.objectContaining({ name: 'Clock rule 1', order: 1, windowDuration: 'PT0S' }),
        '"2"',
      ),
    );
  });

  test('deleting the last clock rule renames nothing: the one before it runs until the close', async () => {
    const { user } = showScreen(CLOCK);

    await user.click(await button('Delete rule 2'));
    const question = within(await screen.findByRole('alertdialog'));
    expect(question.getByText(/Rule 1 then runs until the close/)).toBeInTheDocument();
    await user.click(question.getByRole('button', { name: 'Delete rule' }));

    await waitFor(() =>
      expect(ruleDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog', 'c-2'),
    );
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('the only clock rule cannot be deleted', async () => {
    showScreen(withClockRules(CLOCK_PROTOCOL, [clockRuleSaved(1, {})]));

    expect(await button('Delete rule 1')).toBeDisabled();
    expect(screen.getByText(/A clocked auction needs a clock rule/)).toBeInTheDocument();
  });

  test('once the auction is open, its clock rules no longer apply: they are deleted, and an open rule is added', async () => {
    const { user } = showScreen(withClockRules(OPEN_PROTOCOL, TWO_CLOCK_RULES));

    const rules = within(await screen.findByRole('list', { name: 'Price rules' }));
    expect(rules.getAllByText(/Does not apply to an open auction/)).toHaveLength(2);
    // Such a rule is deleted, not changed.
    expect(screen.queryByRole('button', { name: 'Edit rule 1' })).not.toBeInTheDocument();
    expect(await button('Delete rule 1')).toBeEnabled();

    await user.click(await button('Add a rule'));
    expect(
      editor('New rule').getByRole('radiogroup', { name: 'New rule moves the price by' }),
    ).toBeInTheDocument();
    await user.click(editor('New rule').getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(ruleAdd).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'p-prog',
        expect.objectContaining({ type: 'STEP_BASED_OFFER_PRICE_POLICY', order: 2 }),
      ),
    );
  });

  test('once an open auction is clocked, its price rules no longer apply, and a clock rule is added', async () => {
    const { user } = showScreen({
      ...WITH_RULES,
      protocol: CLOCK_PROTOCOL,
    } as unknown as Auction);

    const rules = within(await screen.findByRole('list', { name: 'Clock rules' }));
    expect(rules.getAllByText(/Does not apply to a clocked auction/)).toHaveLength(2);

    await user.click(await button('Add a rule'));
    expect(editor('New rule').getByLabelText('Drops by')).toBeInTheDocument();
    expect(editor('New rule').getByLabelText('Floor price')).toBeInTheDocument();
  });

  test('a published clock shows its rules and offers no change', async () => {
    showScreen({ ...CLOCK, updateAllowed: false });

    const rules = within(await screen.findByRole('list', { name: 'Clock rules' }));
    expect(rules.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Edit rule 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a rule' })).not.toBeInTheDocument();
  });
});

describe('a sealed auction', () => {
  const SEALED_PROTOCOL = {
    mechanism: { SEALED: 'Hidden offers by a deadline, opened together at auction end' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  };
  const SAVED_SEALED_ID = 's-1';
  const savedSealed = (patch: object = {}): Auction =>
    ({
      ...DRAFT,
      direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
      protocol: SEALED_PROTOCOL,
      policies: [
        {
          id: SAVED_SEALED_ID,
          name: 'Sealed Offer Policy',
          order: 1,
          type: { SEALED_OFFER_POLICY: 'Sealed Offer Policy' },
          revisions: 1,
          improvingOnly: true,
        },
      ],
      ...patch,
    }) as unknown as Auction;

  const editor = () => within(screen.getByRole('group', { name: 'Rules for sealed offers' }));

  async function chooseSealed(user: ReturnType<typeof userEvent.setup>) {
    await user.click(within(await group('Mechanism')).getByRole('radio', { name: /^Sealed/ }));
  }

  test('asks how often an offer may be replaced, and takes no price rules', async () => {
    const { user } = showScreen();
    await chooseSealed(user);

    expect(screen.getByLabelText('Replacements allowed')).toHaveValue(1);
    expect(screen.getByRole('switch', { name: 'Improving only' })).toBeChecked();
    expect(screen.queryByText(/not set up on this screen yet/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a rule' })).not.toBeInTheDocument();
    expect(screen.getByText(/chosen on the Award screen/)).toBeInTheDocument();
  });

  test('is set by one save: the protocol with the sealed offer policy', async () => {
    const { user } = showScreen();
    await chooseSealed(user);
    const replacements = screen.getByLabelText('Replacements allowed');
    await user.clear(replacements);
    await user.type(replacements, '2');
    await user.click(screen.getByRole('switch', { name: 'Improving only' }));
    // What the backend holds once the save is through, as the setup then reads it again.
    jest.mocked(getAuction).mockResolvedValue({ data: savedSealed(), etag: '"2"' });
    jest.mocked(getSetupSummary).mockResolvedValue(summaryOf(savedSealed()));

    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      {
        protocol: { mechanism: 'SEALED', offerVisibility: 'FULL', participantVisibility: 'ALIAS' },
        sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 2, improvingOnly: false },
      },
      '"1"',
    );
    // What was just set is shown as saved: its line is the platform's, once the setup is read again.
    expect(await screen.findByText(savedLineOf(SAVED_SEALED_ID))).toBeInTheDocument();
    expect(screen.queryByLabelText('Replacements allowed')).not.toBeInTheDocument();
  });

  test('with no replacement the first offer is final, and there is nothing to improve on', async () => {
    const { user } = showScreen();
    await chooseSealed(user);
    await user.clear(screen.getByLabelText('Replacements allowed'));
    await user.type(screen.getByLabelText('Replacements allowed'), '0');

    expect(screen.getByRole('switch', { name: 'Improving only' })).toBeDisabled();
  });

  test('without a number of replacements nothing is sent, and the row says so', async () => {
    const { user } = showScreen();
    await chooseSealed(user);
    await user.clear(screen.getByLabelText('Replacements allowed'));

    expect(await saveAndContinue()).toBe(false);

    expect(
      await screen.findByText(
        'Give how many times an offer may be replaced: a whole number, 0 or more.',
      ),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('in a purchase a better offer is a lower one', async () => {
    const { user } = showScreen({
      ...DRAFT,
      direction: { REVERSE: 'Reverse/Descending Price - Buy side' },
    } as unknown as Auction);
    await chooseSealed(user);

    // The switch says what "better" is here; the rule itself is described by the platform.
    expect(screen.getByText(/lower in this reverse auction/)).toBeInTheDocument();
  });

  test('saved, it shows its rules in the platform’s line, and no price rules', async () => {
    showScreen(savedSealed());

    expect(await chosenIn('Mechanism')).toHaveAccessibleName(/^Sealed/);
    expect(await screen.findByText(savedLineOf(SAVED_SEALED_ID))).toBeInTheDocument();
    expect(screen.queryByText('No price rules are saved.')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Price rules' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Replacements allowed')).not.toBeInTheDocument();
  });

  test('its rules are changed on their own, under the policy’s id with the wizard’s version', async () => {
    const { user } = showScreen(savedSealed());

    await user.click(
      await screen.findByRole('button', { name: 'Edit the rules for sealed offers' }),
    );
    const replacements = editor().getByLabelText('Replacements allowed');
    await user.clear(replacements);
    await user.type(replacements, '3');
    await user.click(editor().getByRole('button', { name: 'Save rules' }));

    await waitFor(() =>
      expect(ruleChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        's-1',
        { type: 'SEALED_OFFER_POLICY', revisions: 3, improvingOnly: true },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('group', { name: 'Rules for sealed offers' }),
      ).not.toBeInTheDocument(),
    );
    expect(protocolChange).not.toHaveBeenCalled();
  });

  test('a number that is not one is said in the editor, and nothing is sent', async () => {
    const { user } = showScreen(savedSealed());

    await user.click(
      await screen.findByRole('button', { name: 'Edit the rules for sealed offers' }),
    );
    await user.clear(editor().getByLabelText('Replacements allowed'));
    await user.click(editor().getByRole('button', { name: 'Save rules' }));

    expect(
      editor().getByText(
        'Give how many times an offer may be replaced: a whole number, 0 or more.',
      ),
    ).toBeInTheDocument();
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('a refused change is said in the editor in the backend’s sentence, and what was typed stays', async () => {
    ruleChange.mockRejectedValue(
      refused(
        409,
        'policy-not-for-mechanism',
        'Sealed Offer Policy does not apply to Open auctions',
      ),
    );
    const { user } = showScreen(savedSealed());

    await user.click(
      await screen.findByRole('button', { name: 'Edit the rules for sealed offers' }),
    );
    const replacements = editor().getByLabelText('Replacements allowed');
    await user.clear(replacements);
    await user.type(replacements, '4');
    await user.click(editor().getByRole('button', { name: 'Save rules' }));

    expect(
      await editor().findByText('Sealed Offer Policy does not apply to Open auctions'),
    ).toBeInTheDocument();
    expect(editor().getByLabelText('Replacements allowed')).toHaveValue(4);
  });

  test('an edit that is cancelled sends nothing and shows the saved line again', async () => {
    const { user } = showScreen(savedSealed());

    await user.click(
      await screen.findByRole('button', { name: 'Edit the rules for sealed offers' }),
    );
    await user.click(editor().getByRole('switch', { name: 'Improving only' }));
    await user.click(editor().getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText(savedLineOf(SAVED_SEALED_ID))).toBeInTheDocument();
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('nothing changed: the wizard goes on, and nothing is sent', async () => {
    showScreen(savedSealed());
    await screen.findByRole('button', { name: 'Edit the rules for sealed offers' });

    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).not.toHaveBeenCalled();
    expect(protocolChange).not.toHaveBeenCalled();
    expect(ruleChange).not.toHaveBeenCalled();
  });

  test('published, it shows its rules and offers no change', async () => {
    showScreen(savedSealed({ updateAllowed: false }));

    expect(await screen.findByText(savedLineOf(SAVED_SEALED_ID))).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit the rules for sealed offers' }),
    ).not.toBeInTheDocument();
  });
});

describe('after a change of the mechanism to or from sealed', () => {
  const SEEN = {
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  };
  const OPEN_PROTOCOL = {
    mechanism: { OPEN: 'Open offers, each beating the standing price' },
    ...SEEN,
  };
  const CLOCK_PROTOCOL = {
    mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
    format: {
      FIRST_ACCEPTANCE: "The price moves in the participants' favour; the first to accept it wins",
    },
    onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
    ...SEEN,
  };
  const SEALED_PROTOCOL = {
    mechanism: { SEALED: 'Hidden offers by a deadline, opened together at auction end' },
    ...SEEN,
  };
  const SEALED_POLICY = {
    id: 's-1',
    type: { SEALED_OFFER_POLICY: 'Sealed Offer Policy' },
    revisions: 1,
    improvingOnly: true,
  };
  const holding = (protocol: object, policies: object[], patch: object = {}): Auction =>
    ({
      ...DRAFT,
      direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
      protocol,
      policies,
      ...patch,
    }) as unknown as Auction;
  /** Sealed before, open now: the sealed offer policy stayed, and no price rules are there. */
  const MADE_OPEN = holding(OPEN_PROTOCOL, [SEALED_POLICY]);
  /** Open before, sealed now: the price rules stayed, and no sealed offer policy is there. */
  const MADE_SEALED = holding(SEALED_PROTOCOL, WITH_RULES.policies as object[]);

  const editor = (name: string) => within(screen.getByRole('group', { name }));
  const button = (name: string) => screen.findByRole('button', { name });
  const confirm = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
    user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }));

  test('the sealed offer policy of an auction that is open now no longer applies: it is deleted, not changed', async () => {
    const { user } = showScreen(MADE_OPEN);

    expect(await screen.findByText(savedLineOf(SEALED_POLICY.id))).toBeInTheDocument();
    expect(screen.getByText('Does not apply to an open auction: delete it.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit the rules for sealed offers' }),
    ).not.toBeInTheDocument();

    await user.click(await button('Delete the rules for sealed offers'));
    expect(await screen.findByText('Delete the rules for sealed offers?')).toBeInTheDocument();
    await confirm(user, 'Delete rules');

    await waitFor(() => expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 's-1'));
  });

  test('an open auction without price rules is given its first rule, sent as a price progression', async () => {
    const { user } = showScreen(MADE_OPEN);

    expect(await screen.findByText(/No price rules are saved/)).toBeInTheDocument();
    await user.click(await button('Add a rule'));
    // The first rule runs until the close: it has no place to choose and no length.
    expect(editor('Rule 1').queryByRole('combobox', { name: 'Where it runs' })).toBeNull();
    expect(
      editor('Rule 1').getByRole('radiogroup', { name: 'Rule 1 moves the price by' }),
    ).toBeInTheDocument();
    await user.click(editor('Rule 1').getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Price progression policy',
        policies: [
          {
            type: 'STEP_BASED_OFFER_PRICE_POLICY',
            order: 1,
            windowDuration: 'PT0S',
            value: 1000,
            steps: [1, 2, 3, 5, 10],
          },
        ],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Rule 1' })).not.toBeInTheDocument(),
    );
  });

  test('a clocked auction without rules is given its first clock rule', async () => {
    const { user } = showScreen(holding(CLOCK_PROTOCOL, [SEALED_POLICY]));

    expect(
      await screen.findByText('Does not apply to a clocked auction: delete it.'),
    ).toBeInTheDocument();
    await user.click(await button('Add a rule'));
    await user.type(editor('Rule 1').getByLabelText('Drops by'), '500');
    await user.type(editor('Rule 1').getByLabelText('Floor price'), '8000');
    await user.click(editor('Rule 1').getByRole('button', { name: 'Add rule' }));

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Clock',
        policies: [
          {
            type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
            name: 'Clock rule 1',
            order: 1,
            windowDuration: 'PT0S',
            basis: 'AMOUNT_BASED',
            value: 500,
            duration: 'PT10M',
            thresholdPrice: 8000,
          },
        ],
      }),
    );
  });

  test('a first rule that does not hold is said in its editor, and nothing is sent', async () => {
    const { user } = showScreen(holding(CLOCK_PROTOCOL, []));

    await user.click(await button('Add a rule'));
    await user.click(editor('Rule 1').getByRole('button', { name: 'Add rule' }));

    expect(
      editor('Rule 1').getByText('Rule 1: give an amount or a percentage above zero.'),
    ).toBeInTheDocument();
    expect(policyAdd).not.toHaveBeenCalled();
  });

  test('the price rules of an auction that is sealed now no longer apply: they are deleted together', async () => {
    const { user } = showScreen(MADE_SEALED);

    const rules = within(await screen.findByRole('list', { name: 'Price rules' }));
    expect(rules.getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.getByText('Price rules do not apply to a sealed auction: delete them.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit rule 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a rule' })).not.toBeInTheDocument();

    await user.click(await button('Delete the price rules'));
    expect(await screen.findByText('Delete the price rules?')).toBeInTheDocument();
    await confirm(user, 'Delete rules');

    await waitFor(() =>
      expect(policyDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'p-prog'),
    );
    expect(ruleDelete).not.toHaveBeenCalled();
  });

  test('a sealed auction without its rules for sealed offers is given them', async () => {
    const { user } = showScreen(MADE_SEALED);

    expect(await screen.findByText('No rules for sealed offers are saved.')).toBeInTheDocument();
    await user.click(await button('Add the rules for sealed offers'));
    const replacements = editor('Rules for sealed offers').getByLabelText('Replacements allowed');
    await user.clear(replacements);
    await user.type(replacements, '2');
    await user.click(editor('Rules for sealed offers').getByRole('button', { name: 'Add rules' }));

    await waitFor(() =>
      expect(policyAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'SEALED_OFFER_POLICY',
        revisions: 2,
        improvingOnly: true,
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('group', { name: 'Rules for sealed offers' }),
      ).not.toBeInTheDocument(),
    );
  });

  test('a delete the backend refuses is said beside what was to be deleted, in its sentence', async () => {
    policyDelete.mockRejectedValue(
      refused(
        409,
        'required-policy-delete-not-allowed',
        'Sealed Offer Policy is required in Offer rules: update it instead of deleting it',
      ),
    );
    const { user } = showScreen(MADE_OPEN);

    await user.click(await button('Delete the rules for sealed offers'));
    await confirm(user, 'Delete rules');

    expect(
      await screen.findByText(
        'Sealed Offer Policy is required in Offer rules: update it instead of deleting it',
      ),
    ).toBeInTheDocument();
  });

  test('a refused delete of the price rules is said under them', async () => {
    policyDelete.mockRejectedValue(
      refused(
        409,
        'required-policy-delete-not-allowed',
        'Price Progression Policy is required in Offer rules: update it instead of deleting it',
      ),
    );
    const { user } = showScreen(MADE_SEALED);

    await user.click(await button('Delete the price rules'));
    await confirm(user, 'Delete rules');

    expect(
      await screen.findByText(
        'Price Progression Policy is required in Offer rules: update it instead of deleting it',
      ),
    ).toBeInTheDocument();
  });

  test('published, what was left behind is shown and nothing is offered', async () => {
    showScreen(holding(SEALED_PROTOCOL, WITH_RULES.policies as object[], { updateAllowed: false }));

    expect(await screen.findByRole('list', { name: 'Price rules' })).toBeInTheDocument();
    expect(screen.getByText('No rules for sealed offers are saved.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete the price rules' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add the rules for sealed offers' })).toBeNull();
  });
});

describe('the platform’s description of the rules for sealed offers', () => {
  const SEALED_SAVED = {
    ...DRAFT,
    direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
    protocol: {
      mechanism: { SEALED: 'Hidden offers by a deadline, opened together at auction end' },
      participantVisibility: { HIDDEN: 'Nothing of who the others are' },
      offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
    },
    policies: [
      {
        id: 's-1',
        name: 'Sealed Offer Policy',
        order: 1,
        type: { SEALED_OFFER_POLICY: 'Sealed Offer Policy' },
        revisions: 1,
        improvingOnly: true,
      },
    ],
  } as unknown as Auction;
  const sealedSection = () => screen.getByRole('region', { name: 'Sealed offers' });
  const described = (place: HTMLElement) =>
    within(place).queryByRole('status', { name: PLATFORM_DESCRIPTION });

  test('is shown while they are set up, for the values as they would be saved, and the screen writes no sentence of its own', async () => {
    const { user } = showScreen();
    await user.click(within(await group('Mechanism')).getByRole('radio', { name: /^Sealed/ }));

    const replacements = screen.getByLabelText('Replacements allowed');
    await user.clear(replacements);
    await user.type(replacements, '2');

    await waitFor(
      () =>
        expect(described(sealedSection())).toHaveTextContent(
          'Platform: SEALED_OFFER_POLICY {"revisions":2,"improvingOnly":true}',
        ),
      { timeout: 3000 },
    );
    expect(within(sealedSection()).queryByText(/^One sealed offer each/)).toBeNull();
  });

  test('is shown in the editor of the saved rules, from what is saved', async () => {
    const { user } = showScreen(SEALED_SAVED);

    await user.click(
      await screen.findByRole('button', { name: 'Edit the rules for sealed offers' }),
    );
    const editor = screen.getByRole('group', { name: 'Rules for sealed offers' });

    expect(
      await within(editor).findByRole('status', { name: PLATFORM_DESCRIPTION }),
    ).toHaveTextContent('Platform: SEALED_OFFER_POLICY {"revisions":1,"improvingOnly":true}');
  });
});

describe('the platform’s description of the price rules', () => {
  const rule = (name: string) => screen.getByRole('group', { name });
  const described = (place: HTMLElement) =>
    within(place).queryByRole('status', { name: PLATFORM_DESCRIPTION });
  /** The rules the last preview was asked about: each with its name and its place. */
  const lastAsked = () => {
    const [, , policy] = jest.mocked(previewPolicy).mock.calls.at(-1)!;
    return policy as { name?: string; policies?: { name?: string; order?: number }[] };
  };
  const eventually = (expectation: () => void) => waitFor(expectation, { timeout: 3000 });

  const SAVED_CLOCK = {
    ...DRAFT,
    direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
    protocol: {
      mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
      format: {
        FIRST_ACCEPTANCE:
          "The price moves in the participants' favour; the first to accept it wins",
      },
      onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
      participantVisibility: { HIDDEN: 'Nothing of who the others are' },
      offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
    },
    policies: [
      {
        id: 'p-prog',
        type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
        policies: [
          {
            id: 'c-1',
            name: 'Clock rule 1',
            order: 1,
            type: { CLOCK_BASED_PRICE_CHANGE_POLICY: 'Clock Based Price Change Policy' },
            windowDuration: 'PT0S',
            basis: 'AMOUNT_BASED',
            value: 500,
            duration: 'PT10M',
            thresholdPrice: 8000,
          },
        ],
      },
    ],
  } as unknown as Auction;

  test('each rule of an open auction is described before the first save, from one preview of them all, and the screen writes no line of its own', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));

    await eventually(() =>
      expect(described(rule('Rule 2'))).toHaveTextContent(
        /Platform: STEP_BASED_OFFER_PRICE_POLICY \{"order":2,"windowDuration":"PT0S","value":1000/,
      ),
    );
    expect(described(rule('Rule 1'))).toHaveTextContent(
      /Platform: STEP_BASED_OFFER_PRICE_POLICY \{"order":1,"windowDuration":"PT30M","value":1000/,
    );
    // A rule alone is not described by the backend, and the answer is read by name.
    expect(lastAsked()).toMatchObject({
      type: 'PRICE_PROGRESSION_POLICY',
      policies: [
        { name: 'Rule 1', order: 1 },
        { name: 'Rule 2', order: 2 },
      ],
    });
    expect(within(rule('Rule 1')).queryByText(/^Steps of /)).toBeNull();
  });

  test('a rule the form finds wrong is not described, and the others still are', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('One step');
    await user.click(screen.getByRole('button', { name: 'Add a rule' }));
    await eventually(() => expect(described(rule('Rule 2'))).toBeInTheDocument());

    await user.clear(within(rule('Rule 2')).getByLabelText('One step'));

    await eventually(() => expect(described(rule('Rule 2'))).toBeNull());
    expect(described(rule('Rule 1'))).toHaveTextContent(/"order":1,"windowDuration":"PT30M"/);
    expect(lastAsked().policies).toEqual([expect.objectContaining({ name: 'Rule 1', order: 1 })]);
  });

  test('a clock rule is not described before the first save: the preview reads the saved format, and none is saved', async () => {
    const { user } = showScreen();
    await user.click(within(await group('Mechanism')).getByRole('radio', { name: /^Clocked/ }));
    await user.type(within(rule('Rule 1')).getByLabelText(/^(Drops|Rises) by$/), '500');
    await user.type(within(rule('Rule 1')).getByLabelText(/^(Floor|Ceiling) price$/), '8000');

    // The screen's own line stays, with the way the chosen format moves the price.
    expect(
      await within(rule('Rule 1')).findByText(/Drops INR 500 every 10 minutes, down to a floor/),
    ).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(described(rule('Rule 1'))).toBeNull();
    for (const [, , policy] of jest.mocked(previewPolicy).mock.calls) {
      expect(JSON.stringify(policy)).not.toContain('CLOCK_BASED_PRICE_CHANGE_POLICY');
    }
  });

  test('a saved rule being changed is described among the saved ones, as it would be saved', async () => {
    const { user } = showScreen(WITH_RULES);
    await user.click(await screen.findByRole('button', { name: 'Edit rule 1' }));

    await eventually(() =>
      expect(described(rule('Rule 1'))).toHaveTextContent(
        /Platform: STEP_BASED_OFFER_PRICE_POLICY \{"order":1,"windowDuration":"PT30M","value":1000/,
      ),
    );
    const step = within(rule('Rule 1')).getByLabelText('One step');
    await user.clear(step);
    await user.type(step, '750');

    await eventually(() =>
      expect(described(rule('Rule 1'))).toHaveTextContent(/"windowDuration":"PT30M","value":750/),
    );
    expect(lastAsked().policies).toEqual([
      expect.objectContaining({ name: 'Rule 1', order: 1, value: 750 }),
      expect.objectContaining({ name: 'Rule 2', order: 2, value: 2 }),
    ]);
    expect(within(rule('Rule 1')).queryByText(/^Steps of /)).toBeNull();
  });

  test('a new rule of a saved auction is described at the place it is given', async () => {
    const { user } = showScreen(WITH_RULES);
    await user.click(await screen.findByRole('button', { name: 'Add a rule' }));

    await eventually(() =>
      expect(described(rule('New rule'))).toHaveTextContent(
        /Platform: STEP_BASED_OFFER_PRICE_POLICY \{"order":2,"windowDuration":"PT30M"/,
      ),
    );
    // Before the last: the saved rules around it, the last still until the close.
    expect(lastAsked().policies).toEqual([
      expect.objectContaining({ name: 'Rule 1', order: 1, value: 1000 }),
      expect.objectContaining({ name: 'Rule 2', order: 2, type: 'STEP_BASED_OFFER_PRICE_POLICY' }),
      expect.objectContaining({ name: 'Rule 3', order: 3, value: 2, windowDuration: 'PT0S' }),
    ]);
  });

  test('a saved clock rule being changed is described: its format is saved', async () => {
    const { user } = showScreen(SAVED_CLOCK);
    await user.click(await screen.findByRole('button', { name: 'Edit rule 1' }));

    await eventually(() =>
      expect(described(rule('Rule 1'))).toHaveTextContent(
        /Platform: CLOCK_BASED_PRICE_CHANGE_POLICY \{"order":1,"windowDuration":"PT0S","basis":"AMOUNT_BASED","value":500/,
      ),
    );
    expect(lastAsked()).toMatchObject({ name: 'Clock', policies: [{ name: 'Rule 1' }] });
  });
});
