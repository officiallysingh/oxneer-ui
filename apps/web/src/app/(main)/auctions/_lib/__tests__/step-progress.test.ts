import type { OwnParticipant, OwnStepState, Step } from '@oxneer/api';

import {
  hasCompletedMandatorySteps,
  kindInWords,
  progressOn,
  STATE_IN_WORDS,
  stepsOfPhase,
  termsOf,
} from '../step-progress';

function step(
  id: string,
  phase: 'PRE_AUCTION' | 'POST_AUCTION',
  order: number,
  mandatory = true,
  type = 'TNC_FORM_STEP',
): Step {
  return {
    id,
    order,
    mandatory,
    phase: { [phase]: phase },
    type: { [type]: type },
    name: id,
  } as unknown as Step;
}

function recordWith(steps: Record<string, OwnStepState>): OwnParticipant {
  return {
    stepProgress: Object.entries(steps).map(([stepId, state]) => ({
      stepId,
      state: { [state]: state },
      history: [],
    })),
  } as unknown as OwnParticipant;
}

const WORKFLOW = [
  step('price', 'POST_AUCTION', 1),
  step('deposit', 'PRE_AUCTION', 2),
  step('terms', 'PRE_AUCTION', 1),
  step('survey', 'PRE_AUCTION', 3, false),
];

describe('the steps of a phase', () => {
  it('are those of that phase alone, in the auctioneer’s order', () => {
    expect(stepsOfPhase(WORKFLOW, 'PRE_AUCTION').map((each) => each.id)).toEqual([
      'terms',
      'deposit',
      'survey',
    ]);
    expect(stepsOfPhase(WORKFLOW, 'POST_AUCTION').map((each) => each.id)).toEqual(['price']);
  });

  it('are none for an auction that names no steps', () => {
    expect(stepsOfPhase(null, 'PRE_AUCTION')).toEqual([]);
    expect(stepsOfPhase(undefined, 'POST_AUCTION')).toEqual([]);
  });

  it('leave the auction’s own list as it was', () => {
    const before = WORKFLOW.map((each) => each.id);

    stepsOfPhase(WORKFLOW, 'PRE_AUCTION');

    expect(WORKFLOW.map((each) => each.id)).toEqual(before);
  });
});

describe('a participant’s progress on a step', () => {
  const record = recordWith({ terms: 'COMPLETED', deposit: 'SUBMITTED' });

  it('is the entry with the step’s id', () => {
    expect(progressOn(record, { id: 'deposit' })?.stepId).toBe('deposit');
  });

  it('is nothing for a step that was not opened for them, and for nobody’s record', () => {
    expect(progressOn(record, { id: 'survey' })).toBeNull();
    expect(progressOn(null, { id: 'terms' })).toBeNull();
    expect(progressOn(record, { id: null })).toBeNull();
  });
});

describe('whether the mandatory steps of a phase are completed', () => {
  it('yes when each of them is, whatever the optional ones and the other phase say', () => {
    const record = recordWith({ terms: 'COMPLETED', deposit: 'COMPLETED', survey: 'PENDING' });

    expect(hasCompletedMandatorySteps(WORKFLOW, record, 'PRE_AUCTION')).toBe(true);
    expect(hasCompletedMandatorySteps(WORKFLOW, record, 'POST_AUCTION')).toBe(false);
  });

  it.each<OwnStepState>(['PENDING', 'SUBMITTED', 'REJECTED', 'SKIPPED'])(
    'no while one of them is %s',
    (state) => {
      const record = recordWith({ terms: 'COMPLETED', deposit: state });

      expect(hasCompletedMandatorySteps(WORKFLOW, record, 'PRE_AUCTION')).toBe(false);
    },
  );

  it('no while one of them was not opened', () => {
    expect(
      hasCompletedMandatorySteps(WORKFLOW, recordWith({ terms: 'COMPLETED' }), 'PRE_AUCTION'),
    ).toBe(false);
  });

  it('yes for a phase without a mandatory step, also with no record', () => {
    expect(
      hasCompletedMandatorySteps([step('survey', 'PRE_AUCTION', 1, false)], null, 'PRE_AUCTION'),
    ).toBe(true);
    expect(hasCompletedMandatorySteps([], null, 'PRE_AUCTION')).toBe(true);
  });
});

describe('the words of a step', () => {
  it.each([
    ['TNC_FORM_STEP', 'Terms and conditions'],
    ['PARTICIPATION_FORM_STEP', 'Participation form'],
    ['FORM_STEP', 'Form'],
    ['BANK_DETAIL_FORM_STEP', 'Bank details'],
    ['PRE_AUCTION_PAYMENT_STEP', 'Payment'],
    ['POST_AUCTION_PAYMENT_STEP', 'Payment'],
  ])('a %s is "%s"', (type, words) => {
    expect(kindInWords(step('any', 'PRE_AUCTION', 1, true, type))).toBe(words);
  });

  it.each<[OwnStepState, string]>([
    ['PENDING', 'To do'],
    ['SUBMITTED', 'Waiting for the auctioneer'],
    ['REJECTED', 'Rejected'],
    ['SKIPPED', 'Skipped'],
    ['COMPLETED', 'Done'],
  ])('progress that is %s reads "%s"', (state, words) => {
    expect(STATE_IN_WORDS[state].text).toBe(words);
  });
});

describe('the terms of a terms step', () => {
  const terms = (part: Record<string, unknown>) =>
    ({ ...step('terms', 'PRE_AUCTION', 1), ...part }) as Step;

  test('written in the step', () => {
    expect(termsOf(terms({ tncText: '<p>Pay on time.</p>', tncBlobId: null }))).toEqual({
      text: '<p>Pay on time.</p>',
      documentId: null,
    });
  });

  test('given as a document', () => {
    expect(termsOf(terms({ tncText: null, tncBlobId: 'file-1' }))).toEqual({
      text: null,
      documentId: 'file-1',
    });
  });

  test('both', () => {
    expect(termsOf(terms({ tncText: 'Pay on time.', tncBlobId: 'file-1' }))).toEqual({
      text: 'Pay on time.',
      documentId: 'file-1',
    });
  });

  test('a step of another kind has none', () => {
    expect(termsOf(step('deposit', 'PRE_AUCTION', 2, true, 'PRE_AUCTION_PAYMENT_STEP'))).toEqual({
      text: null,
      documentId: null,
    });
  });
});
