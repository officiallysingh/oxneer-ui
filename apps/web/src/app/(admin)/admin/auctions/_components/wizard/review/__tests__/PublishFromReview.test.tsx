import {
  getAuction,
  getSetupSummary,
  listEntryCloseTypes,
  publishAuction,
  type Auction,
  type AuctionSetupSummary,
  type EntryCloseType,
} from '@oxneer/api';
import { Button, toast } from '@oxneer/ui';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider, useAuctionSetup } from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  prepareJsdomForMenus,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { PublishFromReview } from '../PublishFromReview';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  listEntryCloseTypes: jest.fn(),
  publishAuction: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));
const mockRouter = { push: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
// The frame around the review: which screens hold something that is not saved.
const mockWizard = { unsavedSteps: new Set<number>() };
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => mockWizard,
}));

const auctionRead = jest.mocked(getAuction);
const summaryRead = jest.mocked(getSetupSummary);
const publish = jest.mocked(publishAuction);

const DRAFT = { ...auctionIn('SCHEDULED'), id: 'a1' };
// The backend says of a published auction that its setup takes no change any more.
const PUBLISHED = { ...auctionIn('PUBLISHED'), id: 'a1', updateAllowed: false } as Auction;
const READY: AuctionSetupSummary = { publishable: true, entryCloseRequired: false, steps: {} };
const ASKS: AuctionSetupSummary = { ...READY, entryCloseRequired: true };
const INCOMPLETE: AuctionSetupSummary = {
  publishable: false,
  entryCloseRequired: false,
  steps: {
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
const TYPES = [
  { AT_START: 'Nobody enters once the auction has started' },
  { AT_CLOSE: 'People can enter until the scheduled close' },
  { BEFORE_CLOSE: 'People can enter until so long before the scheduled close' },
] as EntryCloseType[];

const ASK_TO_PUBLISH = 'Publish auction…';
const askToPublish = () => screen.findByRole('button', { name: ASK_TO_PUBLISH });
const question = () => screen.findByRole('dialog');
const confirmIn = (dialog: HTMLElement) =>
  within(dialog).findByRole('button', { name: 'Publish auction' });

/** Stands for the screen that uploads a file of the auction. */
function FileOnItsWay() {
  const setup = useAuctionSetup();
  return (
    <Button type="button" onClick={() => setup.setFilesChanging(true)}>
      Start an upload
    </Button>
  );
}

function showPublishing(auction: Auction = DRAFT) {
  const opened = { data: auction, etag: '"1"' };
  auctionRead.mockResolvedValue(opened);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <FileOnItsWay />
      <PublishFromReview />
    </AuctionSetupProvider>,
  );
  return { user: userEvent.setup() };
}

beforeAll(prepareJsdomForMenus);

beforeEach(() => {
  jest.resetAllMocks();
  mockWizard.unsavedSteps = new Set();
  summaryRead.mockResolvedValue(READY);
  jest.mocked(listEntryCloseTypes).mockResolvedValue(TYPES);
  publish.mockResolvedValue({ etag: '"2"' });
  jest.spyOn(toast, 'success').mockImplementation(() => '');
  jest.spyOn(toast, 'error').mockImplementation(() => '');
});

afterEach(() => jest.restoreAllMocks());

describe('publishing from the review', () => {
  test('is offered once the summary says the auction can be published', async () => {
    showPublishing();

    await waitFor(async () => expect(await askToPublish()).toBeEnabled());
    expect(await askToPublish()).toHaveAccessibleDescription('Publishing freezes the setup.');
  });

  test('is not offered while something is missing, and says so', async () => {
    summaryRead.mockResolvedValue(INCOMPLETE);
    showPublishing();

    await waitFor(async () =>
      expect(await askToPublish()).toHaveAccessibleDescription(
        'Complete what is missing to publish.',
      ),
    );
    expect(await askToPublish()).toBeDisabled();
  });

  test('is not offered while a screen holds something that is not saved, and names the screen', async () => {
    mockWizard.unsavedSteps = new Set([4, 5]);
    showPublishing();

    await waitFor(async () =>
      expect(await askToPublish()).toHaveAccessibleDescription(
        'Save what is not saved on Participation and Award first: it would not be published.',
      ),
    );
    expect(await askToPublish()).toBeDisabled();
  });

  test('is not offered before the summary is read', async () => {
    summaryRead.mockReturnValue(new Promise(() => {}));
    showPublishing();

    expect(await askToPublish()).toBeDisabled();
  });

  test('is not offered while a file of the auction is on its way', async () => {
    const { user } = showPublishing();
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(screen.getByRole('button', { name: 'Start an upload' }));

    expect(await askToPublish()).toBeDisabled();
  });

  test('asks first; leaving the question publishes nothing', async () => {
    const { user } = showPublishing();
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    const dialog = await question();
    expect(within(dialog).getByRole('heading')).toHaveTextContent('Publish “Vintage watch”?');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(publish).not.toHaveBeenCalled();
    expect(await askToPublish()).toBeEnabled();
  });

  test('publishes, and leads on to the auction’s own page, where it is run', async () => {
    publish.mockResolvedValue({ etag: '"2"' });
    const { user } = showPublishing({
      ...DRAFT,
      accessibility: { PUBLIC: 'Any registered user' },
    } as Auction);
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    expect(mockRouter.push).not.toHaveBeenCalled();
    await user.click(await confirmIn(await question()));

    await waitFor(() => expect(publish).toHaveBeenCalledWith(expect.anything(), 'a1', undefined));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Published “Vintage watch”'));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/admin/auctions/a1/view'));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  test('an auction by invitation leads on to its invitations, with the form open', async () => {
    publish.mockResolvedValue({ etag: '"2"' });
    const { user } = showPublishing({
      ...DRAFT,
      accessibility: { PRIVATE: 'Invited users only' },
    } as Auction);
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    await user.click(await confirmIn(await question()));

    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith('/admin/auctions/a1/view?tab=people&invite=1'),
    );
  });

  test('a refused publishing leads nowhere', async () => {
    publish.mockRejectedValue(
      refused(409, 'auction-publish-not-allowed', 'This auction can no longer be published.'),
    );
    const { user } = showPublishing();
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    await user.click(await confirmIn(await question()));

    await waitFor(() => expect(publish).toHaveBeenCalled());
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  test('where the platform asks until when people can enter, the answer is sent with it', async () => {
    summaryRead.mockResolvedValue(ASKS);
    const { user } = showPublishing();
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    const dialog = await question();
    expect(await confirmIn(dialog)).toBeDisabled();
    await user.click(
      await within(dialog).findByRole('radio', {
        name: 'Nobody enters once the auction has started',
      }),
    );
    await user.click(await confirmIn(dialog));

    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(expect.anything(), 'a1', { type: 'AT_START' }),
    );
  });

  test('a setup that became incomplete meanwhile is said in the platform’s sentence, and the wizard’s summary is read again', async () => {
    const sentence =
      'Correct these before publishing: Schedule and closing: Set when the auction starts and ends';
    publish.mockRejectedValue(refused(409, 'auction-setup-incomplete', sentence));
    const { user } = showPublishing();
    await waitFor(async () => expect(await askToPublish()).toBeEnabled());

    await user.click(await askToPublish());
    const dialog = await question();
    summaryRead.mockResolvedValue(INCOMPLETE);
    await user.click(await confirmIn(dialog));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(sentence);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(async () => expect(await askToPublish()).toBeDisabled());
    expect(await askToPublish()).toHaveAccessibleDescription(
      'Complete what is missing to publish.',
    );
  });

  test('a published auction has nothing to publish', async () => {
    showPublishing(PUBLISHED);

    await waitFor(() => expect(summaryRead).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: ASK_TO_PUBLISH })).toBeNull();
  });
});
