import {
  getSetupSummary,
  listEntryCloseTypes,
  publishAuction,
  type AuctionSetupSummary,
  type EntryCloseType,
} from '@oxneer/api';
import { toast } from '@oxneer/ui';
import type { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  auctionIn,
  newQueryClient,
  notedRoutes,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { PublishDialog } from '../PublishDialog';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getSetupSummary: jest.fn(),
  listEntryCloseTypes: jest.fn(),
  publishAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readSummary = jest.mocked(getSetupSummary);
const readTypes = jest.mocked(listEntryCloseTypes);
const publish = jest.mocked(publishAuction);

// As the backend answered them (recorded in packages/api/src/auction-setup/__tests__/answers).
const TYPES: EntryCloseType[] = [
  { AT_START: 'Nobody enters once the auction has started' },
  { AT_CLOSE: 'People can enter until the scheduled close' },
  { BEFORE_CLOSE: 'People can enter until so long before the scheduled close' },
] as EntryCloseType[];
const NOTHING_TO_ASK: AuctionSetupSummary = {
  publishable: true,
  entryCloseRequired: false,
  steps: {},
};
const ASKS: AuctionSetupSummary = { publishable: true, entryCloseRequired: true, steps: {} };
const INCOMPLETE: AuctionSetupSummary = {
  publishable: false,
  entryCloseRequired: false,
  steps: {
    OFFER_RULES: {
      step: 'OFFER_RULES',
      name: 'Offer rules',
      complete: false,
      missing: [
        { code: 'setup.offer.rules.mechanism.required', message: 'Choose how offers are made' },
      ],
    },
    SCHEDULE_AND_CLOSING: {
      step: 'SCHEDULE_AND_CLOSING',
      name: 'Schedule and closing',
      complete: false,
      missing: [
        { code: 'setup.schedule.required', message: 'Set when the auction starts and ends' },
      ],
    },
  },
};
const LEAD_TOO_LONG =
  'The entry would close 2 Hours before the scheduled close, but the Auction runs 1 Hour: choose a shorter time, or close the entry at the start';

const AUCTION = auctionIn('SCHEDULED');
const onClose = jest.fn();
let client: QueryClient;
const routes = notedRoutes();

beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  client = newQueryClient(routes);
  readSummary.mockResolvedValue(NOTHING_TO_ASK);
  readTypes.mockResolvedValue(TYPES);
  publish.mockResolvedValue({ etag: '"5"' });
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

const openDialog = () =>
  renderOnPage(client, <PublishDialog auction={AUCTION} onClose={onClose} />);
const publishButton = () => screen.findByRole('button', { name: 'Publish auction' });
const answer = (label: string) => screen.findByRole('radio', { name: label });

describe('an auction whose setup is complete and leaves nothing to ask', () => {
  test('is published without an answer, after it said what can never be changed again', async () => {
    openDialog();

    expect(
      await screen.findByText(/its listings can never\s+be changed again/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(readTypes).not.toHaveBeenCalled();

    await userEvent.click(await publishButton());

    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(expect.anything(), AUCTION.id, undefined),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Published “Vintage watch”'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('the setup is read when the dialog opens, never taken from an earlier read', async () => {
    client.setQueryData(['auctions', 'setup', AUCTION.id, 'summary'], INCOMPLETE);

    openDialog();

    expect(await publishButton()).toBeEnabled();
    expect(readSummary).toHaveBeenCalledTimes(1);
  });
});

describe('an auction that asks until when people can enter', () => {
  beforeEach(() => readSummary.mockResolvedValue(ASKS));

  test('nothing is chosen at first, and it cannot be published until something is', async () => {
    openDialog();

    for (const type of TYPES) {
      expect(await answer(Object.values(type)[0] as string)).not.toBeChecked();
    }
    expect(await publishButton()).toBeDisabled();
    expect(publish).not.toHaveBeenCalled();
  });

  test('the choices are the platform’s sentences, and the chosen one is sent', async () => {
    openDialog();

    await userEvent.click(await answer('People can enter until the scheduled close'));
    await userEvent.click(await publishButton());

    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(expect.anything(), AUCTION.id, { type: 'AT_CLOSE' }),
    );
  });

  test('"so long before the close" needs its time, sent as a duration', async () => {
    openDialog();

    await userEvent.click(
      await answer('People can enter until so long before the scheduled close'),
    );
    expect(await publishButton()).toBeDisabled();

    await userEvent.type(screen.getByRole('textbox', { name: /^Time before the close/ }), '30');
    await userEvent.click(await publishButton());

    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(expect.anything(), AUCTION.id, {
        type: 'BEFORE_CLOSE',
        lead: 'PT30M',
      }),
    );
  });

  test('a time that is no whole number above 0 is told at the field, and nothing is sent', async () => {
    openDialog();

    await userEvent.click(
      await answer('People can enter until so long before the scheduled close'),
    );
    await userEvent.type(screen.getByRole('textbox', { name: /^Time before the close/ }), '0');

    expect(await screen.findByText('Enter a whole number above 0')).toBeInTheDocument();
    expect(await publishButton()).toBeDisabled();
  });

  test('a time longer than the auction runs is told at the field, in the platform’s sentence', async () => {
    publish.mockRejectedValue(refused(409, 'entry-close-lead-exceeds-schedule', LEAD_TOO_LONG));
    openDialog();

    await userEvent.click(
      await answer('People can enter until so long before the scheduled close'),
    );
    const lead = screen.getByRole('textbox', { name: /^Time before the close/ });
    await userEvent.type(lead, '120');
    await userEvent.click(await publishButton());

    expect(await screen.findByText(LEAD_TOO_LONG)).toBeInTheDocument();
    expect(lead).toHaveAttribute('aria-invalid', 'true');
    expect(onClose).not.toHaveBeenCalled();

    // Another time is another try: the refusal of the last one goes.
    await userEvent.clear(lead);
    await userEvent.type(lead, '30');
    expect(screen.queryByText(LEAD_TOO_LONG)).not.toBeInTheDocument();
    expect(await publishButton()).toBeEnabled();
  });

  test('says when the choices do not load, and reads them again', async () => {
    readTypes.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something went wrong'));
    openDialog();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await answer('Nobody enters once the auction has started')).toBeInTheDocument();
  });
});

describe('an auction that cannot be published', () => {
  test('shows what is missing, each screen with the way to it, and offers no publishing', async () => {
    readSummary.mockResolvedValue(INCOMPLETE);
    openDialog();

    expect(await screen.findByText('This auction can’t be published yet.')).toBeInTheDocument();
    const schedule = screen.getByRole('link', { name: 'Schedule and closing' });
    expect(schedule).toHaveAttribute('href', `/admin/auctions/${AUCTION.id}/edit?step=3`);
    expect(screen.getByRole('link', { name: 'Offer rules' })).toHaveAttribute(
      'href',
      `/admin/auctions/${AUCTION.id}/edit?step=2`,
    );
    expect(screen.getByText('Set when the auction starts and ends')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish auction' })).not.toBeInTheDocument();
    // The way on is into the setup, where the first thing is missing.
    expect(screen.getByRole('link', { name: 'Open setup' })).toHaveAttribute(
      'href',
      `/admin/auctions/${AUCTION.id}/edit?step=2`,
    );
  });

  test('inside the wizard the ways into the setup open its screens, and the dialog closes', async () => {
    readSummary.mockResolvedValue(INCOMPLETE);
    const onOpenScreen = jest.fn();
    renderOnPage(
      newQueryClient(),
      <PublishDialog auction={AUCTION} onClose={onClose} onOpenScreen={onOpenScreen} />,
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Schedule and closing' }));
    expect(onOpenScreen).toHaveBeenLastCalledWith(3);

    await user.click(screen.getByRole('button', { name: 'Open setup' }));
    expect(onOpenScreen).toHaveBeenLastCalledWith(2);
    expect(screen.queryByRole('link', { name: 'Open setup' })).not.toBeInTheDocument();
  });

  test('a setup that became incomplete meanwhile: the platform’s sentence, and the setup read again', async () => {
    const sentence =
      'Correct these before publishing: Schedule and closing: Set when the auction starts and ends';
    publish.mockRejectedValue(refused(409, 'auction-setup-incomplete', sentence));
    openDialog();

    readSummary.mockResolvedValue(INCOMPLETE);
    await userEvent.click(await publishButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(await screen.findByRole('link', { name: 'Schedule and closing' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('an auction someone published or deleted meanwhile: said, and the dialog closes', async () => {
    const sentence = 'Only an Auction still being set up can be published, this one is Published';
    publish.mockRejectedValue(refused(409, 'auction-publish-not-allowed', sentence));
    openDialog();

    await userEvent.click(await publishButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sentence));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a change at the same moment is left to the app, and the dialog stays for another try', async () => {
    publish.mockRejectedValue(
      refused(409, 'concurrency-failure-exception', 'The record was changed at the same moment'),
    );
    openDialog();

    await userEvent.click(await publishButton());

    await waitFor(() => expect(routes.changedAtTheSameMoment).toHaveBeenCalledTimes(1));
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(await publishButton()).toBeEnabled();
  });

  test('a setup that cannot be read says so and is read again', async () => {
    readSummary.mockRejectedValueOnce(
      refused(500, 'internal-server-error', 'Something went wrong'),
    );
    openDialog();

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The setup of this auction could not be read.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));

    expect(await publishButton()).toBeEnabled();
  });
});
