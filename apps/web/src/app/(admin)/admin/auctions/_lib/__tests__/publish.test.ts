import { problemOfAnswer, type AuctionSetupSummary } from '@oxneer/api';

import { entryCloseOf, leadProblemOf, missingOf, NO_ANSWER, refusalOf } from '../publish';

// As the backend answered them (recorded in packages/api/src/auction-setup/__tests__/answers).
const DRAFT: AuctionSetupSummary = {
  publishable: false,
  entryCloseRequired: false,
  steps: {
    BASICS_AND_UNIT: {
      step: 'BASICS_AND_UNIT',
      name: 'Basics and unit',
      complete: true,
      missing: [],
    },
    OFFER_RULES: {
      step: 'OFFER_RULES',
      name: 'Offer rules',
      complete: false,
      missing: [
        { code: 'setup.offer.rules.mechanism.required', message: 'Choose how offers are made' },
        {
          code: 'setup.offer.rules.visibility.required',
          message: 'Choose what participants see of each other and of the offers',
        },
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
    PARTICIPATION: { step: 'PARTICIPATION', name: 'Participation', complete: true, missing: [] },
    AWARD: { step: 'AWARD', name: 'Award', complete: true, missing: [] },
  },
};

const refused = (status: number, code: string, detail: string, violations: unknown[] = []) =>
  problemOfAnswer(status, { status, code, title: 'Refused', detail, violations });

describe('missingOf', () => {
  it('lists what is missing by screen, in the platform’s sentences', () => {
    expect(missingOf(DRAFT)).toEqual([
      {
        screen: 2,
        name: 'Offer rules',
        findings: [
          'Choose how offers are made',
          'Choose what participants see of each other and of the offers',
        ],
      },
      {
        screen: 3,
        name: 'Schedule and closing',
        findings: ['Set when the auction starts and ends'],
      },
    ]);
  });

  it('is empty for a complete setup, and for a summary without screens', () => {
    expect(missingOf({ publishable: true, steps: { AWARD: { missing: [] } } })).toEqual([]);
    expect(missingOf({})).toEqual([]);
  });

  it('keeps the order of the screens whatever order the answer has', () => {
    const summary: AuctionSetupSummary = {
      steps: {
        AWARD: { name: 'Award', missing: [{ message: 'Choose who wins' }] },
        BASICS_AND_UNIT: { name: 'Basics and unit', missing: [{ message: 'Name an auctioneer' }] },
      },
    };

    expect(missingOf(summary).map((missing) => missing.screen)).toEqual([1, 5]);
  });
});

describe('the answer to "until when can people enter?"', () => {
  it('is nothing until one is chosen: nothing is preselected', () => {
    expect(NO_ANSWER.type).toBeNull();
    expect(entryCloseOf(NO_ANSWER)).toBeNull();
  });

  it.each(['AT_START', 'AT_CLOSE'] as const)('%s is sent without a time', (type) => {
    expect(entryCloseOf({ ...NO_ANSWER, type, leadAmount: '30' })).toEqual({ type });
  });

  it('BEFORE_CLOSE is sent with its time as a duration', () => {
    const answer = { ...NO_ANSWER, type: 'BEFORE_CLOSE' as const };

    expect(entryCloseOf({ ...answer, leadAmount: '30' })).toEqual({
      type: 'BEFORE_CLOSE',
      lead: 'PT30M',
    });
    expect(entryCloseOf({ ...answer, leadAmount: ' 2 ', leadUnit: 'hours' })).toEqual({
      type: 'BEFORE_CLOSE',
      lead: 'PT2H',
    });
  });

  it.each([
    ['', 'Enter how long before the scheduled close'],
    ['0', 'Enter a whole number above 0'],
    ['-5', 'Enter a whole number above 0'],
    ['1.5', 'Enter a whole number above 0'],
    ['soon', 'Enter a whole number above 0'],
  ])('BEFORE_CLOSE with "%s" is not complete: %s', (leadAmount, problem) => {
    const answer = { ...NO_ANSWER, type: 'BEFORE_CLOSE' as const, leadAmount };

    expect(leadProblemOf(answer)).toBe(problem);
    expect(entryCloseOf(answer)).toBeNull();
  });

  it('the time is not asked about for another answer', () => {
    expect(leadProblemOf({ ...NO_ANSWER, type: 'AT_START', leadAmount: 'soon' })).toBeNull();
  });
});

describe('refusalOf: where a refused publishing is shown', () => {
  it('a time longer than the auction runs: at the time, in the platform’s sentence', () => {
    const sentence =
      'The entry would close 2 Hours before the scheduled close, but the Auction runs 1 Hour: choose a shorter time, or close the entry at the start';

    expect(refusalOf(refused(409, 'entry-close-lead-exceeds-schedule', sentence))).toEqual({
      place: 'lead',
      sentence,
    });
  });

  it('a time the backend does not take: at the time, in the violation’s sentence', () => {
    const problem = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        {
          code: '400',
          message: 'The time before the scheduled close must be longer than 0',
          details: 'Invalid value for property entryClose.lead',
        },
      ],
    );

    expect(refusalOf(problem)).toEqual({
      place: 'lead',
      sentence: 'The time before the scheduled close must be longer than 0',
    });
  });

  it.each([
    'auction-setup-incomplete',
    'auction-publish-needs-entry-close',
    'entry-close-not-for-mechanism',
    'entry-close-not-with-step-deadline',
  ])('%s: the setup is no longer what the dialog showed', (code) => {
    expect(refusalOf(refused(409, code, 'The platform’s sentence'))).toEqual({
      place: 'setup',
      sentence: 'The platform’s sentence',
    });
  });

  it.each([
    [409, 'auction-publish-not-allowed'],
    [404, 'auction-not-found'],
  ])('%i %s: the auction is not one to publish any more', (status, code) => {
    expect(refusalOf(refused(status, code, 'Auction not found')).place).toBe('gone');
  });

  it('anything else is said as it came, and what is no answer of the backend in our words', () => {
    expect(refusalOf(refused(500, 'internal-server-error', 'Something went wrong'))).toEqual({
      place: 'other',
      sentence: 'Something went wrong',
    });
    expect(refusalOf(new TypeError('Failed to fetch'))).toEqual({
      place: 'other',
      sentence: 'The auction could not be published. Try again.',
    });
  });
});
