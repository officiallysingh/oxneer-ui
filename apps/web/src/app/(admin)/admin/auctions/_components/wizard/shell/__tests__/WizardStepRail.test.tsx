import { getAuction, getSetupSummary, type Auction } from '@oxneer/api';
import { screen, within } from '@testing-library/react';

import { AuctionSetupProvider } from '../../../../_context';
import { auctionIn, newQueryClient, renderOnPage } from '../../../../testing/auction-testing';
import { WizardStepRail } from '../WizardStepRail';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const mockWizard = {
  step: 6,
  auctionId: 'a1',
  inviteStats: null,
  unsavedSteps: new Set<number>(),
  goToStep: jest.fn(),
};
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => mockWizard,
}));

const DRAFT = {
  ...auctionIn('DRAFT', 'Vintage watch'),
  id: 'a1',
  accessibility: { PUBLIC: 'Open to everyone' },
} as unknown as Auction;

function showRail() {
  const opened = { data: DRAFT, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  jest.mocked(getSetupSummary).mockResolvedValue({
    publishable: false,
    entryCloseRequired: false,
    steps: {
      PARTICIPATION: { step: 'PARTICIPATION', name: 'Participation', complete: true },
    },
  } as never);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <WizardStepRail />
    </AuctionSetupProvider>,
  );
}

const entryOf = (screenName: string) =>
  screen.getByRole('button', { name: new RegExp(`^${screenName}`) });

beforeEach(() => {
  jest.resetAllMocks();
  mockWizard.unsavedSteps = new Set();
});

describe('the rail of the setup’s screens', () => {
  test('says of a screen what the setup summary says', async () => {
    showRail();

    expect(await screen.findByText('Complete')).toBeInTheDocument();
    expect(within(entryOf('Participation')).getByText('Complete')).toBeInTheDocument();
  });

  test('marks a screen that holds something not saved, whatever the summary says of it', async () => {
    mockWizard.unsavedSteps = new Set([4]);
    showRail();

    expect(await within(entryOf('Participation')).findByText('Not saved')).toBeInTheDocument();
    expect(within(entryOf('Award')).queryByText('Not saved')).not.toBeInTheDocument();
  });
});
