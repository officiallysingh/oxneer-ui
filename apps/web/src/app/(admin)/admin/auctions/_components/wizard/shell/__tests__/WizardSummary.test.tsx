import { getAuction, getSetupSummary, type Auction, type AuctionSetupSummary } from '@oxneer/api';
import { screen, within } from '@testing-library/react';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { WizardHeader } from '../WizardHeader';
import { WizardSummary } from '../WizardSummary';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
// The frame around the panels: nobody is invited yet.
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => ({ inviteStats: null }),
}));

const summaryRead = jest.mocked(getSetupSummary);

const DRAFT = {
  ...auctionIn('DRAFT', 'Vintage watch'),
  id: 'a1',
  direction: { FORWARD: 'Forward auction, selling' },
  accessibility: { PUBLIC: 'Open to everyone' },
  protocol: { mechanism: { OPEN: 'Open bids, each must beat the standing price' } },
  settings: { currency: 'INR', timeZone: 'Asia/Kolkata', roundingMode: 'HALF_UP' },
} as unknown as Auction;

const SUMMARY: AuctionSetupSummary = {
  publishable: false,
  entryCloseRequired: false,
  steps: {
    BASICS_AND_UNIT: {
      step: 'BASICS_AND_UNIT',
      name: 'Basics and unit',
      complete: true,
      points: [
        { kind: 'SETTING', type: 'DIRECTION', text: 'Forward auction, selling' },
        { kind: 'SETTING', type: 'UNIT', text: 'Single unit: Phone, opening price ₹10,000' },
      ],
    },
    OFFER_RULES: {
      step: 'OFFER_RULES',
      name: 'Offer rules',
      complete: true,
      points: [
        { kind: 'POLICY', type: 'STEP_BASED_OFFER_PRICE_POLICY', id: 'r1', text: 'Steps of ₹100' },
      ],
    },
    SCHEDULE_AND_CLOSING: {
      step: 'SCHEDULE_AND_CLOSING',
      name: 'Schedule and closing',
      complete: false,
      points: [],
    },
  },
};

function showOfSaved(auction: Auction = DRAFT) {
  const opened = { data: auction, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <WizardHeader />
      <WizardSummary />
    </AuctionSetupProvider>,
  );
}

function showOfNew() {
  renderOnPage(
    newQueryClient(),
    <NewAuctionSetupProvider>
      <WizardHeader />
      <WizardSummary />
    </NewAuctionSetupProvider>,
  );
}

const group = (title: string) => screen.findByRole('group', { name: title });

beforeEach(() => {
  jest.resetAllMocks();
  summaryRead.mockResolvedValue(SUMMARY);
});

describe('the summary beside the screens of a saved auction', () => {
  test('says of each screen what the platform’s setup summary says', async () => {
    showOfSaved();

    const basics = await group('Basics and unit');
    expect(within(basics).getByText('Forward auction, selling')).toBeInTheDocument();
    expect(
      within(basics).getByText('Single unit: Phone, opening price ₹10,000'),
    ).toBeInTheDocument();
    expect(within(await group('Offer rules')).getByText('Steps of ₹100')).toBeInTheDocument();
  });

  test('says so where a screen holds nothing yet', async () => {
    showOfSaved();

    expect(
      within(await group('Schedule and closing')).getByText('Nothing set yet'),
    ).toBeInTheDocument();
    expect(within(await group('Award')).getByText('Nothing set yet')).toBeInTheDocument();
  });

  test('shows the auction’s facts in the platform’s labels', async () => {
    showOfSaved();

    const facts = await screen.findByRole('list', { name: 'Auction facts' });
    const labels = within(facts)
      .getAllByRole('listitem')
      .map((fact) => fact.getAttribute('aria-label'));
    expect(labels).toEqual([
      'Direction: Forward auction, selling',
      'Who can join: Open to everyone',
      'Mechanism: Open bids, each must beat the standing price',
      'Regional settings: INR',
    ]);
  });

  test('waits for the summary with a placeholder', () => {
    summaryRead.mockReturnValue(new Promise(() => {}));
    showOfSaved();

    expect(screen.getByRole('status', { name: 'Reading the summary' })).toBeInTheDocument();
    expect(screen.queryByRole('group')).toBeNull();
  });

  test('says when the summary cannot be read', async () => {
    summaryRead.mockRejectedValue(refused(500, 'internal', 'Something went wrong'));
    showOfSaved();

    expect(await screen.findByText('The summary could not be read.')).toBeInTheDocument();
  });
});

describe('the summary beside the screens of a new auction', () => {
  test('says when it appears, and shows no facts', () => {
    showOfNew();

    expect(screen.getByText('Appears once Basics and unit is saved.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Auction facts' })).toBeNull();
    expect(summaryRead).not.toHaveBeenCalled();
  });
});

describe('the wizard’s header', () => {
  test('names a saved auction by its title as the backend holds it', async () => {
    showOfSaved();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Vintage watch');
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(
      'Edit auction',
    );
  });

  test('says of a new auction that it is not saved yet', () => {
    showOfNew();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('New auction');
    expect(screen.getByText('Not saved yet')).toBeInTheDocument();
  });
});
