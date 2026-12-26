import type { AuctionSetupSummary } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import { savedLinesOf, withSavedLine } from '../saved-lines';

/** A complete setup as the backend summed it up: an open rule, a terms step, the winner rule. */
const recorded = recordedAnswer('049-setup-summary-2.json').body as AuctionSetupSummary;

describe('savedLinesOf', () => {
  test('gives the summary’s sentence of each saved rule and step, by its id', () => {
    const lines = savedLinesOf(recorded);

    expect(Object.fromEntries(lines)).toEqual({
      '6b2cce31ee2aae071686ed02': 'Steps of ₹100 (1, 2 or 5 steps), until the close',
      '6b2cce31ee2aae071686ed07': 'Accept the terms and conditions',
      '6b2cce31ee2aae071686ecfb': 'The highest bid wins and pays its own price',
    });
  });

  test('leaves out what the summary says of a setting, and of a rule that is not set up', () => {
    const lines = [...savedLinesOf(recorded).values()];

    expect(lines).not.toContain('Forward auction, selling');
    expect(lines).not.toContain('No soft close');
  });

  test('has nothing while the summary is not read', () => {
    expect(savedLinesOf(undefined).size).toBe(0);
  });

  test('leaves out a point without words', () => {
    const summary: AuctionSetupSummary = {
      steps: { AWARD: { points: [{ kind: 'POLICY', id: 'p1', text: '  ' }] } },
    } as AuctionSetupSummary;

    expect(savedLinesOf(summary).size).toBe(0);
  });
});

describe('withSavedLine', () => {
  test('says the rule first, then what follows without it', () => {
    expect(withSavedLine('A tie is broken at random', 'Offers can’t tie in this auction.')).toBe(
      'A tie is broken at random. Offers can’t tie in this auction.',
    );
  });

  test('says what follows alone while the rule’s line is not read', () => {
    expect(withSavedLine(null, 'Offers can’t tie in this auction.')).toBe(
      'Offers can’t tie in this auction.',
    );
  });
});
