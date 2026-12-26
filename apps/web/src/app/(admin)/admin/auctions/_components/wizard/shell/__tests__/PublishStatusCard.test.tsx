import { getAuction, getSetupSummary, type Auction, type AuctionSetupSummary } from '@oxneer/api';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider } from '../../../../_context';
import { auctionIn, newQueryClient, renderOnPage } from '../../../../testing/auction-testing';
import { PublishStatusCard } from '../PublishStatusCard';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const mockWizard = { step: 2, goToStep: jest.fn() };
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => mockWizard,
}));

const DRAFT = {
  ...auctionIn('DRAFT', 'Vintage watch'),
  id: 'a1',
  accessibility: { PUBLIC: 'Open to everyone' },
} as unknown as Auction;

// The backend says of a published auction that its setup takes no change any more.
const PUBLISHED = { ...auctionIn('PUBLISHED', 'Vintage watch'), id: 'a1', updateAllowed: false };

const READY: AuctionSetupSummary = {
  publishable: true,
  entryCloseRequired: false,
  steps: {
    BASICS_AND_UNIT: {
      step: 'BASICS_AND_UNIT',
      name: 'Basics and unit',
      complete: true,
      warnings: [{ code: 'no-reserve-price', message: 'No reserve price' }],
      points: [],
    },
  },
} as unknown as AuctionSetupSummary;

function showOnScreen(step: number, auction: Auction = DRAFT) {
  mockWizard.step = step;
  const opened = { data: auction, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <PublishStatusCard />
    </AuctionSetupProvider>,
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getSetupSummary).mockResolvedValue(READY);
});

describe('"Before you publish" beside the screens', () => {
  test('says whether the auction can be published and leads to the review', async () => {
    showOnScreen(2);

    expect(await screen.findByText('Ready to publish · 1 warning')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open review' }));

    expect(mockWizard.goToStep).toHaveBeenCalledWith(6);
  });

  test('offers no way to the review on the review itself', async () => {
    showOnScreen(6);

    expect(await screen.findByText('Ready to publish · 1 warning')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open review' })).not.toBeInTheDocument();
  });

  test('of a published auction says that the setup is frozen and leads to the auction’s own page', async () => {
    showOnScreen(2, { ...PUBLISHED, accessibility: { PUBLIC: 'Open to everyone' } } as Auction);

    expect(await screen.findByText('Setup is frozen')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the auction' })).toHaveAttribute(
      'href',
      '/admin/auctions/a1/view',
    );
    expect(screen.queryByRole('button', { name: 'Open review' })).toBeNull();
  });

  test('of a published auction by invitation leads to its invitations', async () => {
    showOnScreen(2, { ...PUBLISHED, accessibility: { PRIVATE: 'Invited users only' } } as Auction);

    expect(await screen.findByRole('link', { name: 'Invite people' })).toHaveAttribute(
      'href',
      '/admin/auctions/a1/view?tab=people&invite=1',
    );
  });
});
