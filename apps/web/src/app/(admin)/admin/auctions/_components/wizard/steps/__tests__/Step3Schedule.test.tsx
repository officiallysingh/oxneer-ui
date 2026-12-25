import {
  addPolicy,
  deletePolicy,
  getAuction,
  getSetupSummary,
  previewPolicy,
  reschedule,
  setSchedule,
  updatePolicy,
  type Auction,
} from '@oxneer/api';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, useAuctionSetup } from '../../../../_context';
import { ScheduleFormProvider } from '../../../../_context/ScheduleFormContext';
import type { SelfSavingScreen } from '../../../../_hooks/useWizardFrame';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
  PLATFORM_DESCRIPTION,
  describedByItsValues,
} from '../../../../testing/auction-testing';
import { Step3Schedule } from '../Step3Schedule';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  previewPolicy: jest.fn(),
  setSchedule: jest.fn(),
  reschedule: jest.fn(),
  addPolicy: jest.fn(),
  updatePolicy: jest.fn(),
  deletePolicy: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
// The viewer sits in Dubai; the auction runs on Kolkata's clock.
jest.mock('@/hooks/useViewerTimeZone', () => ({ useViewerTimeZone: () => 'Asia/Dubai' }));
// The picker is the UI package's own: here a plain field stands in for it, holding the same
// value ("2099-12-20T10:00"). The journey on the real backend picks from the real one.
jest.mock('@oxneer/ui', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual('@oxneer/ui'),
    DateTimePicker: (props: {
      id?: string;
      value?: string;
      disabled?: boolean;
      onChange: (value: string) => void;
    }) =>
      createElement('input', {
        id: props.id,
        value: props.value ?? '',
        disabled: props.disabled,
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

const firstSave = jest.mocked(setSchedule);
const change = jest.mocked(reschedule);
const softCloseAdd = jest.mocked(addPolicy);
const softCloseChange = jest.mocked(updatePolicy);
const softCloseDelete = jest.mocked(deletePolicy);

const OPEN = { mechanism: { OPEN: 'Open offers, each beating the standing price' } };
const SEALED = { mechanism: { SEALED: 'One hidden offer each' } };

const DRAFT: Auction = {
  ...auctionIn('DRAFT'),
  id: 'a1',
  updateAllowed: true,
  settings: { timeZone: 'Asia/Kolkata' },
} as unknown as Auction;
const OPEN_DRAFT = { ...DRAFT, protocol: OPEN } as unknown as Auction;
const SEALED_DRAFT = { ...DRAFT, protocol: SEALED } as unknown as Auction;

const SOFT_CLOSE_POLICY = {
  id: 'sc-1',
  type: { SOFT_CLOSE_POLICY: 'Soft Close Policy' },
  reference: { FROM_AUCTION_END_TIME: 'From Auction End Time' },
  duration: 'PT2M',
  limit: 5,
};
// As the backend reads a scheduled auction back (recorded: auction-scheduled-duration-200.json).
const SCHEDULED = {
  ...OPEN_DRAFT,
  status: { type: { SCHEDULED: 'Scheduled' } },
  schedule: {
    startTime: '2099-12-20T10:00:00+05:30',
    endTime: '2099-12-20T12:00:00+05:30',
    endMode: { DURATION: 'Runs for a set time' },
  },
  latestPossibleClose: '2099-12-20T12:10:00+05:30',
  policies: [SOFT_CLOSE_POLICY],
} as unknown as Auction;

function Screen() {
  const setup = useAuctionSetup();
  return (
    <ScheduleFormProvider setup={setup}>
      <Step3Schedule />
    </ScheduleFormProvider>
  );
}

function showScreen(auction: Auction = OPEN_DRAFT) {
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
    saved = (await wizard.screens.get(3)?.save()) ?? false;
  });
  return saved;
}

const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const chosenIn = (name: string) =>
  within(screen.getByRole('radiogroup', { name })).getByRole('radio', { checked: true });
const softCloseSection = () => screen.getByRole('region', { name: 'Soft close' });
/** The platform's words for the rule being edited there, or null. */
const describedIn = (place: HTMLElement) =>
  within(place).queryByRole('status', { name: PLATFORM_DESCRIPTION });

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(previewPolicy).mockImplementation(describedByItsValues);
  wizard.screens.clear();
  wizard.unsaved.clear();
  firstSave.mockResolvedValue({ id: 'a1', etag: '"2"' });
  change.mockResolvedValue({ etag: '"2"' });
  softCloseAdd.mockResolvedValue({ id: 'sc-new', etag: '"2"' });
  softCloseChange.mockResolvedValue({ etag: '"2"' });
  softCloseDelete.mockResolvedValue({ etag: '"2"' });
});

describe('a schedule that is not set yet', () => {
  test('starts without a start, running for two hours, on the auction’s own clock', async () => {
    showScreen();

    expect(await screen.findByLabelText('Start')).toHaveValue('');
    expect(chosenIn('End mode')).toHaveAccessibleName('Runs for');
    expect(screen.getByLabelText('Hours')).toHaveValue(2);
    expect(screen.getByLabelText('Minutes')).toHaveValue(0);
    expect(screen.getByText(/Times are on the auction’s clock: Asia\/Kolkata/)).toBeInTheDocument();
    expect(screen.queryByLabelText('End time')).not.toBeInTheDocument();
  });

  test('is not saved without a start: the field says so and nothing is sent', async () => {
    showScreen();
    await screen.findByLabelText('Start');

    expect(await saveAndContinue()).toBe(false);

    expect(await screen.findByText('Set when the auction starts.')).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('shows the chosen start on the auction’s clock with the viewer’s own time beside it, and when it closes', async () => {
    showScreen();
    await screen.findByLabelText('Start');

    pick('Start', '2099-12-20T10:00');

    expect(
      screen.getByText('20 Dec 2099, 10:00 AM IST · Your time: 20 Dec 2099, 8:30 AM GST'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Closes 20 Dec 2099, 12:00 PM IST · Your time: 20 Dec 2099, 10:30 AM GST'),
    ).toBeInTheDocument();
  });

  test('that runs for a set time is set with its soft close, in one save with the auction’s version', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');

    pick('Start', '2099-12-20T10:00');
    type('Hours', '3');
    type('Minutes', '30');
    await user.click(screen.getByRole('switch', { name: 'Soft close' }));
    type('By', '2');
    type('At most', '5');

    expect(wizard.unsaved.get(3)).toBe(true);
    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      {
        startTime: '2099-12-20T10:00:00+05:30',
        endMode: 'DURATION',
        offerDuration: 'PT3H30M',
        softClose: { reference: 'FROM_AUCTION_END_TIME', duration: 'PT2M', limit: 5 },
      },
      '"1"',
    );
    await waitFor(() => expect(wizard.unsaved.get(3)).toBe(false));
  });

  test('that ends at a set time sends its end on the auction’s clock, and no duration', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');

    pick('Start', '2099-12-20T10:00');
    await user.click(screen.getByRole('radio', { name: 'Ends at' }));
    pick('End time', '2099-12-20T16:45');

    expect(screen.queryByLabelText('Hours')).not.toBeInTheDocument();
    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]![2]).toEqual({
      startTime: '2099-12-20T10:00:00+05:30',
      endMode: 'TIME_RANGE',
      endTime: '2099-12-20T16:45:00+05:30',
    });
  });

  test('offers the end already worked out when the end mode changes', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');

    await user.click(screen.getByRole('radio', { name: 'Ends at' }));

    expect(screen.getByLabelText('End time')).toHaveValue('2099-12-20T12:00');
  });

  test('a soft close counted from the latest offer, without a limit', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');

    await user.click(screen.getByRole('switch', { name: 'Soft close' }));
    await user.click(screen.getByRole('radio', { name: /^From the latest offer’s time/ }));
    type('By', '3');

    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]![2].softClose).toEqual({
      reference: 'FROM_LATEST_OFFER_TIME',
      duration: 'PT3M',
    });
  });

  test('says the latest possible close of a soft close with a limit', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');

    await user.click(screen.getByRole('switch', { name: 'Soft close' }));
    type('At most', '5');

    expect(
      within(softCloseSection()).getByText(
        /^At the latest the auction closes 20 Dec 2099, 12:10 PM IST/,
      ),
    ).toBeInTheDocument();
  });

  test('a soft close must add at least a minute: its field says so before anything is sent', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');

    await user.click(screen.getByRole('switch', { name: 'Soft close' }));
    expect(within(softCloseSection()).getByText('At least 1 minute.')).toBeInTheDocument();
    type('By', '0');

    expect(await saveAndContinue()).toBe(false);
    expect(
      await within(softCloseSection()).findByText('A soft close must add at least 1 minute'),
    ).toBeInTheDocument();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('shows a refusal about the length at the duration, in the backend’s sentence', async () => {
    const tooShort =
      'The auction would run 20 Minutes, but the price rule policies before the last one in Offer rules run 30 Minutes';
    firstSave.mockRejectedValue(
      refused(409, 'schedule-shorter-than-price-rule-policies', tooShort),
    );
    showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');

    expect(await saveAndContinue()).toBe(false);

    expect(await screen.findByText(tooShort)).toBeInTheDocument();
    expect(wizard.unsaved.get(3)).toBe(true);
  });

  test('shows a refused soft close at its field', async () => {
    firstSave.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be greater than or equal to 1',
          details: 'Invalid value for property softClose.limit',
        },
      ]),
    );
    const { user } = showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');
    await user.click(screen.getByRole('switch', { name: 'Soft close' }));

    expect(await saveAndContinue()).toBe(false);

    expect(
      await within(softCloseSection()).findByText('must be greater than or equal to 1'),
    ).toBeInTheDocument();
  });

  test('before the offer rules are set, the soft close waits for them and is not sent', async () => {
    showScreen(DRAFT);
    await screen.findByLabelText('Start');

    expect(screen.getByRole('switch', { name: 'Soft close' })).toBeDisabled();
    expect(
      within(softCloseSection()).getByText('Choose the open mechanism in Offer rules first'),
    ).toBeInTheDocument();

    pick('Start', '2099-12-20T10:00');
    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]![2]).not.toHaveProperty('softClose');
  });

  test('a sealed auction is offered no soft close', async () => {
    showScreen(SEALED_DRAFT);
    await screen.findByLabelText('Start');

    expect(screen.queryByRole('region', { name: 'Soft close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Soft close' })).not.toBeInTheDocument();
  });

  test('once set, the next save is a reschedule of what changed', async () => {
    showScreen();
    await screen.findByLabelText('Start');
    pick('Start', '2099-12-20T10:00');
    expect(await saveAndContinue()).toBe(true);

    type('Hours', '4');
    expect(await saveAndContinue()).toBe(true);

    expect(firstSave).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith(expect.anything(), 'a1', { offerDuration: 'PT4H' }, '"2"');
  });
});

describe('a saved schedule', () => {
  test('is shown on the auction’s clock, with its soft close as it was set', async () => {
    showScreen(SCHEDULED);

    expect(await screen.findByLabelText('Start')).toHaveValue('2099-12-20T10:00');
    expect(chosenIn('End mode')).toHaveAccessibleName('Runs for');
    expect(screen.getByLabelText('Hours')).toHaveValue(2);
    expect(screen.getByText(/^Closes 20 Dec 2099, 12:00 PM IST/)).toBeInTheDocument();
    expect(
      within(softCloseSection()).getByText(
        'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
      ),
    ).toBeInTheDocument();
    expect(
      within(softCloseSection()).getByText(
        /^At the latest the auction closes 20 Dec 2099, 12:10 PM IST/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Soft close' })).not.toBeInTheDocument();
  });

  test('says the latest close of a soft close counted from the latest offer too', async () => {
    const fromLatestOffer = {
      ...SCHEDULED,
      policies: [
        { ...SOFT_CLOSE_POLICY, reference: { FROM_LATEST_OFFER_TIME: 'From Latest Offer Time' } },
      ],
    } as unknown as Auction;
    showScreen(fromLatestOffer);
    await screen.findByLabelText('Start');

    expect(
      within(softCloseSection()).getByText(
        'Each late offer extends the auction by 2 minutes from the time of that offer, up to 5 times',
      ),
    ).toBeInTheDocument();
    expect(
      within(softCloseSection()).getByText(
        /^At the latest the auction closes 20 Dec 2099, 12:10 PM IST/,
      ),
    ).toBeInTheDocument();
  });

  test('without a soft close says that offers in the last moments do not extend it', async () => {
    showScreen({ ...SCHEDULED, policies: [], latestPossibleClose: null } as unknown as Auction);
    await screen.findByLabelText('Start');

    expect(
      within(softCloseSection()).getByText(
        'No soft close: offers in the last moments do not extend the auction.',
      ),
    ).toBeInTheDocument();
  });

  test('left as it is, is not sent again', async () => {
    showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    expect(await saveAndContinue()).toBe(true);

    expect(change).not.toHaveBeenCalled();
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('whose start moved is rescheduled with the start alone', async () => {
    showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    pick('Start', '2099-12-21T09:30');
    expect(await saveAndContinue()).toBe(true);

    expect(change).toHaveBeenCalledWith(
      expect.anything(),
      'a1',
      { startTime: '2099-12-21T09:30:00+05:30' },
      '"1"',
    );
    expect(firstSave).not.toHaveBeenCalled();
  });

  test('changed to end at a set time sends the end mode with its end', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('radio', { name: 'Ends at' }));
    pick('End time', '2099-12-20T13:00');
    expect(await saveAndContinue()).toBe(true);

    expect(change.mock.calls[0]![2]).toEqual({
      endMode: 'TIME_RANGE',
      endTime: '2099-12-20T13:00:00+05:30',
    });
  });

  test('shows a refused reschedule at its field', async () => {
    change.mockRejectedValue(
      refused(400, 'schedule-end-not-after-start', 'Auction end time must be after start time'),
    );
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');
    await user.click(screen.getByRole('radio', { name: 'Ends at' }));
    pick('End time', '2099-12-20T13:00');

    expect(await saveAndContinue()).toBe(false);

    expect(
      await screen.findByText('Auction end time must be after start time'),
    ).toBeInTheDocument();
  });
});

describe('the saved soft close, on its own', () => {
  const WITHOUT_SOFT_CLOSE = {
    ...SCHEDULED,
    policies: [],
    latestPossibleClose: null,
  } as unknown as Auction;
  const editor = () => screen.getByRole('group', { name: 'Soft close' });

  test('is changed whole under its own id, with the auction’s version, and nothing of the schedule is sent', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('button', { name: 'Edit the soft close' }));
    expect(within(editor()).getByLabelText('By')).toHaveValue(2);
    expect(within(editor()).getByLabelText('At most')).toHaveValue(5);
    await user.click(
      within(editor()).getByRole('radio', { name: /^From the latest offer’s time/ }),
    );
    fireEvent.change(within(editor()).getByLabelText('By'), { target: { value: '3' } });
    fireEvent.change(within(editor()).getByLabelText('At most'), { target: { value: '' } });
    await user.click(within(editor()).getByRole('button', { name: 'Save soft close' }));

    await waitFor(() =>
      expect(softCloseChange).toHaveBeenCalledWith(
        expect.anything(),
        'a1',
        'sc-1',
        { type: 'SOFT_CLOSE_POLICY', reference: 'FROM_LATEST_OFFER_TIME', duration: 'PT3M' },
        '"1"',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: 'Soft close' })).not.toBeInTheDocument(),
    );
    expect(change).not.toHaveBeenCalled();
    // The schedule's own form holds nothing unsaved because of it.
    expect(wizard.unsaved.get(3)).toBe(false);
  });

  test('must add at least a minute: the editor says so and nothing is sent', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');
    await user.click(screen.getByRole('button', { name: 'Edit the soft close' }));

    expect(within(editor()).getByText('At least 1 minute.')).toBeInTheDocument();
    fireEvent.change(within(editor()).getByLabelText('By'), { target: { value: '0' } });
    await user.click(within(editor()).getByRole('button', { name: 'Save soft close' }));

    expect(
      await within(editor()).findByText('A soft close must add at least 1 minute'),
    ).toBeInTheDocument();
    expect(softCloseChange).not.toHaveBeenCalled();
  });

  test('a refused change is said in the editor, in the backend’s sentence, and the editor stays', async () => {
    softCloseChange.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'must be greater than or equal to 0',
          details: 'Invalid value for property limit',
        },
      ]),
    );
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');
    await user.click(screen.getByRole('button', { name: 'Edit the soft close' }));
    await user.click(within(editor()).getByRole('button', { name: 'Save soft close' }));

    expect(
      await within(editor()).findByText('At most: must be greater than or equal to 0'),
    ).toBeInTheDocument();
  });

  test('cancelled, is left as it was saved', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');
    await user.click(screen.getByRole('button', { name: 'Edit the soft close' }));
    fireEvent.change(within(editor()).getByLabelText('By'), { target: { value: '9' } });

    await user.click(within(editor()).getByRole('button', { name: 'Cancel' }));

    expect(
      within(softCloseSection()).getByText(
        'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
      ),
    ).toBeInTheDocument();
    expect(softCloseChange).not.toHaveBeenCalled();
  });

  test('is removed after a question', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('button', { name: 'Remove the soft close' }));
    const question = await screen.findByRole('alertdialog', { name: 'Remove the soft close?' });
    expect(softCloseDelete).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Remove soft close' }));

    await waitFor(() =>
      expect(softCloseDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'sc-1'),
    );
  });

  test('is added to a scheduled open auction that has none', async () => {
    const { user } = showScreen(WITHOUT_SOFT_CLOSE);
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('button', { name: 'Add a soft close' }));
    expect(within(editor()).getByLabelText('By')).toHaveValue(2);
    expect(within(editor()).getByLabelText('At most')).toHaveValue(null);
    fireEvent.change(within(editor()).getByLabelText('At most'), { target: { value: '3' } });
    await user.click(within(editor()).getByRole('button', { name: 'Add soft close' }));

    await waitFor(() =>
      expect(softCloseAdd).toHaveBeenCalledWith(expect.anything(), 'a1', {
        type: 'SOFT_CLOSE_POLICY',
        reference: 'FROM_AUCTION_END_TIME',
        duration: 'PT2M',
        limit: 3,
      }),
    );
  });

  test('is not added before the offer rules are set', async () => {
    showScreen({ ...WITHOUT_SOFT_CLOSE, protocol: undefined } as unknown as Auction);
    await screen.findByLabelText('Start');

    expect(screen.queryByRole('button', { name: 'Add a soft close' })).not.toBeInTheDocument();
    expect(
      within(softCloseSection()).getByText('Choose the open mechanism in Offer rules first'),
    ).toBeInTheDocument();
  });

  test('left behind on an auction made sealed does not apply: it is deleted, not changed', async () => {
    const { user } = showScreen({ ...SCHEDULED, protocol: SEALED } as unknown as Auction);
    await screen.findByLabelText('Start');

    expect(
      within(softCloseSection()).getByText('Does not apply to a sealed auction: delete it.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit the soft close' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete the soft close' }));
    const question = await screen.findByRole('alertdialog', { name: 'Delete the soft close?' });
    await user.click(within(question).getByRole('button', { name: 'Delete soft close' }));

    await waitFor(() =>
      expect(softCloseDelete).toHaveBeenCalledWith(expect.anything(), 'a1', 'sc-1'),
    );
  });

  test('a refused removal is said under it', async () => {
    softCloseDelete.mockRejectedValue(
      refused(
        409,
        'policy-not-for-mechanism',
        'Soft Close Policy does not apply to Sealed auctions',
      ),
    );
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');
    await user.click(screen.getByRole('button', { name: 'Remove the soft close' }));
    const question = await screen.findByRole('alertdialog', { name: 'Remove the soft close?' });
    await user.click(within(question).getByRole('button', { name: 'Remove soft close' }));

    expect(
      await within(softCloseSection()).findByText(
        'Soft Close Policy does not apply to Sealed auctions',
      ),
    ).toBeInTheDocument();
  });

  test('held by an auction that is not scheduled yet is shown as saved, and the first schedule carries none', async () => {
    showScreen({ ...OPEN_DRAFT, policies: [SOFT_CLOSE_POLICY] } as unknown as Auction);
    await screen.findByLabelText('Start');

    expect(screen.queryByRole('switch', { name: 'Soft close' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit the soft close' })).toBeInTheDocument();

    pick('Start', '2099-12-20T10:00');
    expect(await saveAndContinue()).toBe(true);
    expect(firstSave.mock.calls[0]![2]).not.toHaveProperty('softClose');
  });

  test('of a published auction is shown without anything to change', async () => {
    showScreen({
      ...SCHEDULED,
      status: { type: { PUBLISHED: 'Published' } },
      updateAllowed: false,
    } as unknown as Auction);
    await screen.findByLabelText('Start');

    expect(
      within(softCloseSection()).getByText(
        'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit the soft close' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove the soft close' })).not.toBeInTheDocument();
  });
});

describe('the platform’s description of a soft close', () => {
  test('is shown while the soft close is set up, for the values as they would be saved, and the screen writes no sentence of its own', async () => {
    const { user } = showScreen();
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('switch', { name: 'Soft close' }));
    await user.click(screen.getByRole('radio', { name: /^From the latest offer’s time/ }));
    type('By', '3');

    await waitFor(
      () =>
        expect(describedIn(softCloseSection())).toHaveTextContent(
          'Platform: SOFT_CLOSE_POLICY {"reference":"FROM_LATEST_OFFER_TIME","duration":"PT3M"}',
        ),
      { timeout: 3000 },
    );
    expect(describedIn(softCloseSection())).toHaveTextContent('In the platform’s own words.');
    expect(within(softCloseSection()).queryByText(/^Each late offer extends/)).toBeNull();
  });

  test('is not asked for while the soft close is off', async () => {
    showScreen();
    await screen.findByLabelText('Start');

    expect(describedIn(softCloseSection())).toBeNull();
    expect(previewPolicy).not.toHaveBeenCalled();
  });

  test('is shown in the editor of the saved soft close, from what is saved, and follows what is typed', async () => {
    const { user } = showScreen(SCHEDULED);
    await screen.findByLabelText('Start');

    await user.click(screen.getByRole('button', { name: 'Edit the soft close' }));
    const editor = screen.getByRole('group', { name: 'Soft close' });
    expect(
      await within(editor).findByRole('status', { name: PLATFORM_DESCRIPTION }),
    ).toHaveTextContent(
      'Platform: SOFT_CLOSE_POLICY {"reference":"FROM_AUCTION_END_TIME","duration":"PT2M","limit":5}',
    );

    fireEvent.change(within(editor).getByLabelText('By'), { target: { value: '9' } });

    await waitFor(
      () => expect(describedIn(editor)).toHaveTextContent('"duration":"PT9M","limit":5'),
      { timeout: 3000 },
    );
  });
});
