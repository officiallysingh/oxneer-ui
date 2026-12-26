import type { Auction, AuctionSetupSummary } from '@oxneer/api';

import {
  isByInvitation,
  publishNoteOf,
  reviewHeadlineOf,
  reviewScreensOf,
  wayOnOf,
} from '../review';

const NO_RESERVE = {
  code: 'setup.basics.reserve.price.not.set',
  message: 'No reserve price, so any final price is accepted',
};
const NO_SCHEDULE = {
  code: 'setup.schedule.required',
  message: 'Set when the auction starts and ends',
};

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
          text: 'Steps of ₹100 (1, 2 or 5 steps), until the close',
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

describe('the review, screen by screen', () => {
  test('lists the five setup screens in their order, each with its name and its number', () => {
    const screens = reviewScreensOf(SUMMARY);

    expect(screens.map((one) => [one.screen, one.title])).toEqual([
      [1, 'Basics and unit'],
      [2, 'Offer rules'],
      [3, 'Schedule and closing'],
      [4, 'Participation'],
      [5, 'Award'],
    ]);
  });

  test('gives each screen the mark, what is missing and the warnings the summary gives it', () => {
    const [basics, , schedule] = reviewScreensOf(SUMMARY);

    expect(basics).toMatchObject({
      mark: { tone: 'done', text: 'Complete', warnings: 1 },
      missing: [],
      warnings: [NO_RESERVE],
    });
    expect(schedule).toMatchObject({
      mark: { tone: 'todo', text: 'Not set' },
      missing: [NO_SCHEDULE],
    });
  });

  test('keeps the summary’s sentences in its words, and says which are about a rule or a step', () => {
    const [basics, offerRules, , participation] = reviewScreensOf(SUMMARY);

    expect(basics!.points.map((point) => [point.text, point.isRuleOrStep])).toEqual([
      ['Forward auction, selling', false],
      ['No reserve price', true],
    ]);
    expect(offerRules!.points.at(-1)).toMatchObject({
      text: 'Steps of ₹100 (1, 2 or 5 steps), until the close',
      isRuleOrStep: true,
    });
    expect(participation!.points).toEqual([
      expect.objectContaining({ text: 'Participants join directly', isRuleOrStep: true }),
    ]);
  });

  test('a screen the summary does not hold is still listed, as not set', () => {
    const screens = reviewScreensOf({ publishable: false, steps: {} });

    expect(screens).toHaveLength(5);
    expect(screens[4]).toMatchObject({
      screen: 5,
      title: 'Award',
      mark: { tone: 'todo', text: 'Not set' },
      points: [],
      descriptions: [],
    });
  });

  test('with the full descriptions each rule and step is said by its evaluation, in the platform’s words', () => {
    const expanded: AuctionSetupSummary = {
      ...SUMMARY,
      steps: {
        ...SUMMARY.steps,
        OFFER_RULES: {
          ...SUMMARY.steps!.OFFER_RULES!,
          points: [SUMMARY.steps!.OFFER_RULES!.points![0]!],
          evaluations: [
            {
              kind: 'POLICY',
              type: 'PRICE_PROGRESSION_POLICY',
              id: 'progression',
              evaluation: { result: null, description: 'The rules run one after another.' },
            },
            {
              kind: 'POLICY',
              type: 'STEP_BASED_OFFER_PRICE_POLICY',
              id: 'rule-1',
              parentId: 'progression',
              evaluation: {
                result: 'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
                description: 'For example if Standing Price is ₹10000 …',
              },
            },
          ],
        },
        PARTICIPATION: {
          ...SUMMARY.steps!.PARTICIPATION!,
          points: [],
          evaluations: [
            {
              kind: 'STEP',
              type: 'TNC_FORM_STEP',
              id: 'terms',
              evaluation: {
                result: 'Terms and Conditions',
                description: 'Participants are required to accept the Terms and Conditions',
                details: { deadlineDescription: 'Accept the terms anytime on or before the start' },
              },
            },
          ],
        },
      },
    };

    const [, offerRules, , participation] = reviewScreensOf(expanded);

    expect(offerRules!.points.map((point) => point.text)).toEqual([
      'Open bids, each must beat the standing price',
    ]);
    expect(offerRules!.descriptions).toEqual([
      { key: 'progression', line: null, text: 'The rules run one after another.', notes: [] },
      {
        key: 'rule-1',
        line: 'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100.',
        text: 'For example if Standing Price is ₹10000 …',
        notes: [],
      },
    ]);
    // A step is read as a step: its deadline comes in words.
    expect(participation!.descriptions).toEqual([
      {
        key: 'terms',
        line: 'Terms and Conditions',
        text: 'Participants are required to accept the Terms and Conditions',
        notes: ['Accept the terms anytime on or before the start'],
      },
    ]);
  });
});

describe('the review’s headline', () => {
  test('says how much is missing before the auction can be published, and the warnings beside', () => {
    expect(reviewHeadlineOf(SUMMARY)).toEqual({
      ready: false,
      title: '1 thing missing before the auction can be published',
      text: '1 warning to check as well.',
    });
    const two: AuctionSetupSummary = {
      ...SUMMARY,
      steps: {
        ...SUMMARY.steps,
        OFFER_RULES: { ...SUMMARY.steps!.OFFER_RULES!, complete: false, missing: [NO_SCHEDULE] },
        BASICS_AND_UNIT: { ...SUMMARY.steps!.BASICS_AND_UNIT!, warnings: [] },
      },
    };
    expect(reviewHeadlineOf(two)).toEqual({
      ready: false,
      title: '2 things missing before the auction can be published',
      text: 'Each is listed with its screen below.',
    });
  });

  test('says the auction is ready where the summary says it can be published', () => {
    const ready: AuctionSetupSummary = {
      ...SUMMARY,
      publishable: true,
      steps: {
        ...SUMMARY.steps,
        SCHEDULE_AND_CLOSING: {
          ...SUMMARY.steps!.SCHEDULE_AND_CLOSING!,
          complete: true,
          missing: [],
        },
      },
    };

    expect(reviewHeadlineOf(ready)).toEqual({
      ready: true,
      title: 'Ready to publish',
      text: 'Every screen is complete. 1 warning to check.',
    });
    expect(reviewHeadlineOf({ publishable: true, steps: {} }).text).toBe(
      'Every screen is complete. No warnings.',
    );
  });

  test('never works out by itself that the auction is ready: nothing missing is not yet publishable', () => {
    expect(reviewHeadlineOf({ publishable: false, steps: {} })).toMatchObject({
      ready: false,
      title: 'Not ready to publish yet',
    });
  });
});

test('an auction is by invitation only where its accessibility says private', () => {
  expect(isByInvitation({ accessibility: { PRIVATE: 'Invited users only' } })).toBe(true);
  expect(isByInvitation({ accessibility: { PUBLIC: 'Any registered user' } })).toBe(false);
  // An auction is not asked twice for what it lacks: without the field it is not private.
  expect(isByInvitation({} as Auction)).toBe(false);
});

describe('what stands beside the publish button', () => {
  const ready = { publishable: true } as AuctionSetupSummary;
  const open = { accessibility: { PUBLIC: 'Any registered user' } } as Auction;
  const byInvitation = { accessibility: { PRIVATE: 'Invited users only' } } as Auction;

  test('nothing while the summary is not read', () => {
    expect(publishNoteOf(undefined, open)).toBeNull();
  });

  test('that something is missing, while the summary says so', () => {
    expect(publishNoteOf({ publishable: false } as AuctionSetupSummary, open)).toBe(
      'Complete what is missing to publish.',
    );
  });

  test('that publishing freezes the setup', () => {
    expect(publishNoteOf(ready, open)).toBe('Publishing freezes the setup.');
  });

  test('and of an auction by invitation, that the invitations come next', () => {
    expect(publishNoteOf(ready, byInvitation)).toBe(
      'Publishing freezes the setup. Then you invite the participants.',
    );
  });
});

describe('where a published auction goes on', () => {
  it('is its own page', () => {
    expect(wayOnOf('a1', { accessibility: { PUBLIC: 'Any registered user' } })).toEqual({
      path: '/admin/auctions/a1/view',
      label: 'Open the auction',
    });
  });

  it('is its invitations, with the form open, when only invited people take part', () => {
    expect(wayOnOf('a1', { accessibility: { PRIVATE: 'Invited users only' } })).toEqual({
      path: '/admin/auctions/a1/view?tab=people&invite=1',
      label: 'Invite people',
    });
  });
});
