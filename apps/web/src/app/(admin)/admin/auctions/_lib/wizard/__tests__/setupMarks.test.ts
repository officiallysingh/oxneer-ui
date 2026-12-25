import type { AuctionSetupSummary, SetupStepSummary } from '@oxneer/api';

import {
  frozenNote,
  markText,
  missingCount,
  reviewMarkOf,
  setupMarkOf,
  warningCount,
} from '../setupMarks';

const finding = (code: string) => ({ code, message: code });
const point = { kind: 'SETTING' as const, type: 'DIRECTION', text: 'Forward auction, selling' };

const complete: SetupStepSummary = { complete: true, points: [point], missing: [], warnings: [] };
const withWarning: SetupStepSummary = { ...complete, warnings: [finding('no-reserve')] };
const notSet: SetupStepSummary = {
  complete: false,
  points: [],
  missing: [finding('mechanism'), finding('visibility')],
  warnings: [],
};
const lacking: SetupStepSummary = {
  complete: false,
  points: [point],
  missing: [finding('deadline-passed')],
  warnings: [finding('no-minimum')],
};

describe('the mark of a setup screen', () => {
  test('complete, as the summary says', () => {
    expect(setupMarkOf(complete)).toEqual({ tone: 'done', text: 'Complete', warnings: 0 });
  });

  test('complete with a warning: still complete, and the warning is counted', () => {
    const mark = setupMarkOf(withWarning);

    expect(mark.tone).toBe('done');
    expect(markText(mark)).toBe('Complete · 1 warning');
  });

  test('nothing saved on it yet: not set, not a count of what a blank screen lacks', () => {
    expect(setupMarkOf(notSet)).toEqual({ tone: 'todo', text: 'Not set', warnings: 0 });
  });

  test('saved but lacking: how many things are missing', () => {
    const mark = setupMarkOf(lacking);

    expect(mark).toEqual({ tone: 'fix', text: '1 missing', warnings: 1 });
    expect(markText(mark)).toBe('1 missing · 1 warning');
  });

  test('not complete and nothing named: said as it is', () => {
    expect(setupMarkOf({ complete: false, points: [point], missing: [] }).text).toBe(
      'Not complete',
    );
  });

  test('no summary yet: not set', () => {
    expect(setupMarkOf(undefined)).toEqual({ tone: 'todo', text: 'Not set', warnings: 0 });
  });

  test('a summary that leaves its lists out reads as empty lists', () => {
    expect(setupMarkOf({ complete: null, points: null, missing: null, warnings: null })).toEqual({
      tone: 'todo',
      text: 'Not set',
      warnings: 0,
    });
  });
});

describe('the note of a frozen setup', () => {
  test('a published auction can be cancelled and set up again', () => {
    expect(frozenNote('PUBLISHED', 'Published')).toBe(
      'Published: setup is frozen. To change it, cancel the auction and set up a new one.',
    );
    expect(frozenNote('LIVE', 'Live')).toContain('cancel the auction');
  });

  test('an auction that is over cannot be cancelled any more', () => {
    expect(frozenNote('CANCELLED', 'Cancelled')).toBe(
      'Cancelled: setup is frozen. To change something, set up a new auction.',
    );
  });
});

describe('the mark of the review', () => {
  const summaryOf = (publishable: boolean, ...steps: SetupStepSummary[]): AuctionSetupSummary => ({
    publishable,
    steps: Object.fromEntries(steps.map((step, index) => [`STEP_${index}`, step])),
  });

  test('publishable: ready, whatever the warnings', () => {
    expect(reviewMarkOf(summaryOf(true, complete, withWarning), false).text).toBe(
      'Ready to publish',
    );
  });

  test('not publishable: everything missing, counted over the screens', () => {
    const summary = summaryOf(false, complete, notSet, lacking);

    expect(missingCount(summary)).toBe(3);
    expect(warningCount(summary)).toBe(1);
    expect(reviewMarkOf(summary, false)).toEqual({ tone: 'fix', text: '3 missing', warnings: 0 });
  });

  test('a frozen setup is published, whatever the summary says by now', () => {
    expect(reviewMarkOf(summaryOf(false, notSet), true).text).toBe('Published');
  });

  test('no summary yet: not ready yet', () => {
    expect(reviewMarkOf(undefined, false)).toEqual({
      tone: 'todo',
      text: 'Not ready yet',
      warnings: 0,
    });
  });
});
