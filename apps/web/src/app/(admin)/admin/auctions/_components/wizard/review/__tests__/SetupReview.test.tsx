import { getAuction, getSetupSummary, type Auction, type AuctionSetupSummary } from '@oxneer/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuctionSetupProvider } from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { SetupReview } from '../SetupReview';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const summaryRead = jest.mocked(getSetupSummary);

const DRAFT = { ...auctionIn('DRAFT'), id: 'a1' };
const NO_RESERVE = {
  code: 'setup.basics.reserve.price.not.set',
  message: 'No reserve price, so any final price is accepted',
};
const NO_SCHEDULE = {
  code: 'setup.schedule.required',
  message: 'Set when the auction starts and ends',
};
const PRICE_RULE = 'Steps of ₹100 (1, 2 or 5 steps), until the close';

const SUMMARY: AuctionSetupSummary = {
  publishable: false,
  entryCloseRequired: false,
  steps: {
    BASICS_AND_UNIT: {
      step: 'BASICS_AND_UNIT',
      name: 'Basics and unit',
      complete: true,
      missing: [],
      warnings: [NO_RESERVE],
      points: [
        { kind: 'SETTING', type: 'DIRECTION', text: 'Forward auction, selling' },
        { kind: 'POLICY', type: 'RESERVE_PRICE_POLICY', text: 'No reserve price' },
      ],
    },
    OFFER_RULES: {
      step: 'OFFER_RULES',
      name: 'Offer rules',
      complete: true,
      missing: [],
      warnings: [],
      points: [
        {
          kind: 'SETTING',
          type: 'MECHANISM',
          text: 'Open bids, each must beat the standing price',
        },
        {
          kind: 'POLICY',
          type: 'STEP_BASED_OFFER_PRICE_POLICY',
          id: 'rule-1',
          parentId: 'progression',
          text: PRICE_RULE,
        },
      ],
    },
    SCHEDULE_AND_CLOSING: {
      step: 'SCHEDULE_AND_CLOSING',
      name: 'Schedule and closing',
      complete: false,
      missing: [NO_SCHEDULE],
      warnings: [],
      points: [],
    },
    PARTICIPATION: {
      step: 'PARTICIPATION',
      name: 'Participation',
      complete: true,
      missing: [],
      warnings: [],
      points: [{ kind: 'STEP', text: 'Participants join directly' }],
    },
    AWARD: {
      step: 'AWARD',
      name: 'Award',
      complete: true,
      missing: [],
      warnings: [],
      points: [
        {
          kind: 'POLICY',
          type: 'WINNER_DETERMINATION_POLICY',
          id: 'win',
          text: 'The highest bid wins and pays its own price',
        },
      ],
    },
  },
};
/** The same setup read with `X-Expand: true`: the price rule is said by its evaluation. */
const EXPANDED: AuctionSetupSummary = {
  ...SUMMARY,
  steps: {
    ...SUMMARY.steps,
    OFFER_RULES: {
      ...SUMMARY.steps!.OFFER_RULES!,
      points: [SUMMARY.steps!.OFFER_RULES!.points![0]!],
      evaluations: [
        {
          kind: 'POLICY',
          type: 'STEP_BASED_OFFER_PRICE_POLICY',
          id: 'rule-1',
          parentId: 'progression',
          evaluation: {
            result: 'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
            description: 'For example if Standing Price is ₹10000 the next Bid could be ₹10100',
          },
        },
      ],
    },
  },
};
const READY: AuctionSetupSummary = {
  ...SUMMARY,
  publishable: true,
  steps: {
    ...SUMMARY.steps,
    SCHEDULE_AND_CLOSING: {
      ...SUMMARY.steps!.SCHEDULE_AND_CLOSING!,
      complete: true,
      missing: [],
      points: [{ kind: 'SETTING', type: 'START_TIME', text: 'Starts 25 Dec, 2026 7:31AM IST' }],
    },
  },
};

const openScreen = jest.fn();
const part = (name: string) => screen.findByRole('region', { name });
const fullDescriptions = () => screen.findByRole('switch', { name: 'Show full descriptions' });

function showReview(auction: Auction = DRAFT) {
  const opened = { data: auction, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <SetupReview onOpenScreen={openScreen} />
    </AuctionSetupProvider>,
  );
  return { user: userEvent.setup() };
}

/** The summary as the backend answers it: with the evaluations only where they are asked for. */
function answerSummary(plain: AuctionSetupSummary, expanded: AuctionSetupSummary = plain) {
  summaryRead.mockImplementation(async (_api, _id, options) =>
    options?.withEvaluations ? expanded : plain,
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  answerSummary(SUMMARY, EXPANDED);
});

describe('the review of a setup', () => {
  test('shows each setup screen with its name, its mark and the summary’s sentences', async () => {
    showReview();

    const basics = await part('Basics and unit');
    expect(within(basics).getByText('Complete · 1 warning')).toBeInTheDocument();
    expect(within(basics).getByText('Forward auction, selling')).toBeInTheDocument();
    expect(within(await part('Offer rules')).getByText(PRICE_RULE)).toBeInTheDocument();
    expect(within(await part('Schedule and closing')).getByText('Not set')).toBeInTheDocument();
    expect(
      screen.getAllByRole('region').map((region) => region.getAttribute('aria-label')),
    ).toEqual(['Basics and unit', 'Offer rules', 'Schedule and closing', 'Participation', 'Award']);
  });

  test('says under each screen what is missing and what to notice, in the platform’s words', async () => {
    showReview();

    const schedule = await part('Schedule and closing');
    expect(within(schedule).getByText('Missing')).toBeInTheDocument();
    expect(within(schedule).getByText(NO_SCHEDULE.message)).toBeInTheDocument();
    const basics = await part('Basics and unit');
    expect(within(basics).getByText('Warnings')).toBeInTheDocument();
    expect(within(basics).getByText(NO_RESERVE.message)).toBeInTheDocument();
    expect(within(await part('Award')).queryByText('Missing')).toBeNull();
  });

  test('says first what stands in the way of publishing', async () => {
    showReview();

    const headline = await screen.findByRole('status', {
      name: 'Whether the auction can be published',
    });
    expect(headline).toHaveTextContent('1 thing missing before the auction can be published');
    expect(headline).toHaveTextContent('1 warning to check as well.');
  });

  test('says the auction is ready where the summary says it can be published', async () => {
    answerSummary(READY);
    showReview();

    const headline = await screen.findByRole('status', {
      name: 'Whether the auction can be published',
    });
    expect(headline).toHaveTextContent('Ready to publish');
    expect(headline).toHaveTextContent('Every screen is complete. 1 warning to check.');
  });

  test('each screen, and each sentence about a rule or a step, leads to where it is edited', async () => {
    const { user } = showReview();

    await user.click(await screen.findByRole('button', { name: 'Edit Schedule and closing' }));
    expect(openScreen).toHaveBeenLastCalledWith(3);

    await user.click(within(await part('Offer rules')).getByRole('button', { name: PRICE_RULE }));
    expect(openScreen).toHaveBeenLastCalledWith(2);
    await user.click(
      within(await part('Participation')).getByRole('button', {
        name: 'Participants join directly',
      }),
    );
    expect(openScreen).toHaveBeenLastCalledWith(4);

    // A plain setting is a sentence, not a way to a rule.
    expect(
      within(await part('Basics and unit')).queryByRole('button', {
        name: 'Forward auction, selling',
      }),
    ).toBeNull();
  });
});

describe('the full descriptions', () => {
  test('are not read until they are asked for', async () => {
    showReview();
    await part('Offer rules');

    expect(await fullDescriptions()).not.toBeChecked();
    for (const [, , options] of summaryRead.mock.calls) {
      expect(options?.withEvaluations ?? false).toBe(false);
    }
  });

  test('replace the short sentence of each rule and step with the platform’s full explanation', async () => {
    const { user } = showReview();
    const offerRules = await part('Offer rules');

    await user.click(await fullDescriptions());

    expect(
      await within(offerRules).findByText(
        'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
      ),
    ).toBeInTheDocument();
    expect(
      within(offerRules).getByText(/For example if Standing Price is ₹10000/),
    ).toBeInTheDocument();
    expect(summaryRead).toHaveBeenCalledWith(expect.anything(), 'a1', { withEvaluations: true });
    // The settings keep their sentences; the rule's short one gives way.
    expect(
      within(offerRules).getByText('Open bids, each must beat the standing price'),
    ).toBeInTheDocument();
    expect(within(offerRules).queryByText(PRICE_RULE)).toBeNull();

    await user.click(await fullDescriptions());
    expect(await within(offerRules).findByText(PRICE_RULE)).toBeInTheDocument();
    expect(within(offerRules).queryByText(/For example if Standing Price/)).toBeNull();
  });

  test('that can’t be read are said so, the short sentences stay, and they are read again when asked', async () => {
    summaryRead.mockImplementation(async (_api, _id, options) => {
      if (options?.withEvaluations) throw refused(500, 'internal-server-error', 'It failed.');
      return SUMMARY;
    });
    const { user } = showReview();
    const offerRules = await part('Offer rules');

    await user.click(await fullDescriptions());

    const problem = await screen.findByRole('alert');
    expect(problem).toHaveTextContent('The full descriptions could not be read.');
    expect(within(offerRules).getByText(PRICE_RULE)).toBeInTheDocument();

    answerSummary(SUMMARY, EXPANDED);
    await user.click(within(problem).getByRole('button', { name: 'Try again' }));

    expect(
      await within(offerRules).findByText(/Bids are increased by selected multiplier/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the review while the summary is not there', () => {
  test('shows that it is being read', async () => {
    summaryRead.mockReturnValue(new Promise(() => {}));
    showReview();

    expect(await screen.findByRole('status', { name: 'Reading the setup' })).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
  });

  test('says when it can’t be read, and reads it again when asked', async () => {
    summaryRead.mockRejectedValue(refused(500, 'internal-server-error', 'It failed.'));
    const { user } = showReview();

    const problem = await screen.findByRole('alert');
    expect(problem).toHaveTextContent('The setup summary could not be read.');

    answerSummary(SUMMARY);
    await user.click(within(problem).getByRole('button', { name: 'Try again' }));

    expect(await part('Basics and unit')).toBeInTheDocument();
  });
});

describe('the review of a published auction', () => {
  // The backend says of a published auction that its setup takes no change any more.
  const PUBLISHED = { ...auctionIn('PUBLISHED'), id: 'a1', updateAllowed: false };

  test('says the setup is frozen, shows what was set up, and marks nothing as missing', async () => {
    answerSummary({
      ...READY,
      steps: {
        ...READY.steps,
        AWARD: { ...READY.steps!.AWARD!, missing: [NO_SCHEDULE], complete: false },
      },
    });
    showReview(PUBLISHED);

    const headline = await screen.findByRole('status', {
      name: 'Whether the auction can be published',
    });
    expect(headline).toHaveTextContent(/setup is frozen/);
    expect(within(await part('Offer rules')).getByText(PRICE_RULE)).toBeInTheDocument();
    expect(screen.queryByText('Missing')).toBeNull();
    expect(screen.queryByText('Warnings')).toBeNull();
    // Nothing can be edited any more: the screens are only looked at.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'View Award' })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: 'Edit Award' })).toBeNull();
  });

  test('of an auction by invitation leads on to its invitations, on the auction’s own page', async () => {
    answerSummary(READY);
    showReview({ ...PUBLISHED, accessibility: { PRIVATE: 'Invited users only' } } as Auction);

    expect(await screen.findByRole('link', { name: 'Invite people' })).toHaveAttribute(
      'href',
      `/admin/auctions/${PUBLISHED.id}/view?tab=people&invite=1`,
    );
  });

  test('of a public auction leads on to the auction’s own page, and offers no invitations', async () => {
    answerSummary(READY);
    showReview({ ...PUBLISHED, accessibility: { PUBLIC: 'Any registered user' } } as Auction);

    expect(await screen.findByRole('link', { name: 'Open the auction' })).toHaveAttribute(
      'href',
      `/admin/auctions/${PUBLISHED.id}/view`,
    );
    expect(screen.queryByRole('link', { name: 'Invite people' })).toBeNull();
  });
});
