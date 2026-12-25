import {
  getAuction,
  getSetupSummary,
  type AuctionSetupSummary,
  type AuctionStatusName,
} from '@oxneer/api';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { SetupFindings } from '../SetupFindings';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const readAuction = jest.mocked(getAuction);
const readSummary = jest.mocked(getSetupSummary);

// The sentences are the backend's (answers/setup-summary-200-draft.json).
const SUMMARY: AuctionSetupSummary = {
  publishable: false,
  steps: {
    BASICS_AND_UNIT: {
      complete: true,
      missing: [],
      warnings: [
        {
          code: 'setup.basics.reserve.price.not.set',
          message: 'No reserve price, so any final price is accepted',
        },
      ],
    },
    OFFER_RULES: {
      complete: false,
      missing: [
        { code: 'setup.offer.rules.mechanism.required', message: 'Choose how offers are made' },
        {
          code: 'setup.offer.rules.visibility.required',
          message: 'Choose what participants see of each other and of the offers',
        },
      ],
      warnings: [],
    },
    AWARD: { complete: true, missing: [], warnings: [] },
  },
};

function renderFindings(step: number, status: AuctionStatusName = 'DRAFT') {
  const updateAllowed = status === 'DRAFT' || status === 'SCHEDULED';
  const opened = { data: { ...auctionIn(status), updateAllowed }, etag: '"1"' };
  readAuction.mockResolvedValue(opened);
  return renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <SetupFindings step={step} />
    </AuctionSetupProvider>,
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  readSummary.mockResolvedValue(SUMMARY);
});

describe('the findings of a setup screen', () => {
  test('what is missing on the screen, in the platform’s sentences', async () => {
    renderFindings(2);

    expect(await screen.findByText('Missing')).toBeInTheDocument();
    expect(screen.getByText('Choose how offers are made')).toBeInTheDocument();
    expect(
      screen.getByText('Choose what participants see of each other and of the offers'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Warnings')).not.toBeInTheDocument();
  });

  test('a warning is listed apart from what is missing, and only this screen’s', async () => {
    renderFindings(1);

    expect(await screen.findByText('Warnings')).toBeInTheDocument();
    expect(
      screen.getByText('No reserve price, so any final price is accepted'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Missing')).not.toBeInTheDocument();
    expect(screen.queryByText('Choose how offers are made')).not.toBeInTheDocument();
  });

  test('two findings of one code (an auctioneer each) are both listed', async () => {
    const unreachable = (username: string) => ({
      code: 'setup.basics.auctioneer.unreachable',
      message: `${username} can't be told of what waits for a decision: deleted or disabled. Only the other auctioneers are emailed`,
    });
    readSummary.mockResolvedValue({
      ...SUMMARY,
      steps: {
        ...SUMMARY.steps,
        BASICS_AND_UNIT: {
          complete: true,
          missing: [],
          warnings: [unreachable('asha.rao'), unreachable('meera.nair')],
        },
      },
    });
    const complaints = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    renderFindings(1);

    expect(await screen.findByText(/^asha\.rao can't be told/)).toBeInTheDocument();
    expect(screen.getByText(/^meera\.nair can't be told/)).toBeInTheDocument();
    // React complains of two children with one key: the code alone does not tell them apart.
    expect(complaints).not.toHaveBeenCalled();
    complaints.mockRestore();
  });

  test('a screen with nothing to say shows nothing', async () => {
    renderFindings(5);

    await waitFor(() => expect(readSummary).toHaveBeenCalled());
    expect(
      screen.queryByRole('region', { name: 'Findings on this screen' }),
    ).not.toBeInTheDocument();
  });

  test('the review and the invitations have no findings of their own', async () => {
    renderFindings(6);

    await waitFor(() => expect(readSummary).toHaveBeenCalled());
    expect(
      screen.queryByRole('region', { name: 'Findings on this screen' }),
    ).not.toBeInTheDocument();
  });

  test('a frozen setup has nothing left to complete', async () => {
    renderFindings(2, 'PUBLISHED');

    await waitFor(() => expect(readSummary).toHaveBeenCalled());
    expect(screen.queryByText('Missing')).not.toBeInTheDocument();
  });

  test('a summary that could not be read is said so, and read again on request', async () => {
    readSummary.mockRejectedValue(refused(503, 'service-unavailable', 'Try again in a moment'));
    renderFindings(2);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'What is missing on this screen could not be read.',
    );
    readSummary.mockResolvedValue(SUMMARY);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Choose how offers are made')).toBeInTheDocument();
  });

  test('an auction that is not created yet has no summary to show', () => {
    renderOnPage(
      newQueryClient(),
      <NewAuctionSetupProvider>
        <SetupFindings step={1} />
      </NewAuctionSetupProvider>,
    );

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(readSummary).not.toHaveBeenCalled();
  });
});
