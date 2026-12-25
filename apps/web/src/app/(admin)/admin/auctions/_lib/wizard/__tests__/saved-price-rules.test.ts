import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_SAVED_RULE,
  placesForNewRule,
  ruleInputAt,
  ruleProblemOf,
  ruleRefusalOf,
  savedProgressionOf,
} from '../saved-price-rules';
import type { PriceWindow } from '../types';

const rule = (patch: Partial<PriceWindow>): PriceWindow => ({
  id: 'r',
  type: 'STEP',
  duration: 'PT30M',
  value: '1000',
  maxValue: '',
  steps: [1, 2, 5],
  clockEveryMinutes: '1',
  clockStopAt: '',
  guardMin: '',
  guardMax: '',
  ...patch,
});

const SAVED: Auction = {
  ...auctionIn('DRAFT'),
  policies: [
    { id: 'p-win', type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' } },
    {
      id: 'p-prog',
      type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
      policies: [
        {
          id: 'r2',
          order: 2,
          type: { FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'Fixed Percentage' },
          windowDuration: 'PT0S',
          value: 2,
        },
        {
          id: 'r1',
          order: 1,
          type: { STEP_BASED_OFFER_PRICE_POLICY: 'Step Based' },
          windowDuration: 'PT30M',
          value: 1000,
          steps: [1, 2, 5],
        },
      ],
    },
  ] as Auction['policies'],
};

describe('the price progression an auction has saved', () => {
  test('is read with its own id and its rules in the order they run', () => {
    const progression = savedProgressionOf(SAVED);

    expect(progression?.id).toBe('p-prog');
    expect(progression?.rules.map((one) => one.id)).toEqual(['r1', 'r2']);
  });

  test('an auction without one has none', () => {
    expect(savedProgressionOf(auctionIn('DRAFT'))).toBeNull();
  });
});

describe('one rule as it is sent', () => {
  test('carries its place and its window', () => {
    expect(
      ruleInputAt(rule({ type: 'PERCENT', value: '3', steps: [], duration: 'PT20M' }), 2, false),
    ).toEqual({
      type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
      order: 2,
      windowDuration: 'PT20M',
      value: 3,
    });
  });

  test('the last rule runs until the close, whatever length it still holds', () => {
    expect(ruleInputAt(rule({ duration: 'PT45M' }), 3, true)).toMatchObject({
      order: 3,
      windowDuration: 'PT0S',
    });
  });
});

describe('a rule checked before it is sent', () => {
  test('says what is wrong under its number', () => {
    expect(ruleProblemOf(rule({ value: '' }), 'Rule 2', false)).toBe(
      'Rule 2: give a step or a percentage above zero.',
    );
    expect(ruleProblemOf(rule({ duration: 'PT0S' }), 'New rule', false)).toBe(
      'New rule: give it a length, or remove the rules after it.',
    );
  });

  test('a rule that holds says nothing, and the last one needs no length', () => {
    expect(ruleProblemOf(rule({}), 'Rule 1', false)).toBeNull();
    expect(ruleProblemOf(rule({ duration: 'PT0S' }), 'Rule 3', true)).toBeNull();
  });
});

describe('a new rule', () => {
  test('starts as steps with a length: it never runs until the close', () => {
    expect(NEW_SAVED_RULE).toMatchObject({ type: 'STEP', duration: 'PT30M' });
  });

  test('goes before any of the rules held, the last one first: after it nothing can be added', () => {
    expect(placesForNewRule(3)).toEqual([
      { order: 3, label: 'Before rule 3, the last' },
      { order: 2, label: 'Before rule 2' },
      { order: 1, label: 'Before rule 1' },
    ]);
    expect(placesForNewRule(1)).toEqual([{ order: 1, label: 'Before rule 1, the last' }]);
  });
});

describe('what the backend refuses of one rule', () => {
  test('a violation is said in its sentence', () => {
    const refusal = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        {
          code: '400',
          message: 'Jump guard max must not be less than min',
          details: 'Invalid value for property jumpGuard.maxNotLessThanMin',
        },
      ],
    );

    expect(ruleRefusalOf(refusal)).toBe('Jump guard max must not be less than min');
  });

  test('a violation that only says what is wrong is said with the property it is about', () => {
    const refusal = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        {
          code: '400',
          message: 'must not be null',
          details: 'Invalid value for property jumpGuard.max',
        },
      ],
    );

    expect(ruleRefusalOf(refusal)).toBe('jumpGuard.max must not be null');
  });

  test.each([
    ['price-progression-policy-malformed', 'Add new price rule policies before the last one'],
    [
      'price-rule-policies-exceed-schedule',
      'The price rule policies before the last one run 1 Hour 30 Minutes, but the auction runs 1 Hour',
    ],
    [
      'policy-amount-too-precise',
      'The amount ₹0.001 of Step Based Offer Price Policy has more decimals than the currency allows (2)',
    ],
    ['policy-update-type-mismatch', 'Policy Type mismatch'],
  ])('%s is said in the backend’s sentence', (code, detail) => {
    expect(ruleRefusalOf(refused(409, code, detail))).toBe(detail);
  });

  test('anything else is not about the rule', () => {
    expect(
      ruleRefusalOf(refused(409, 'resource-changed', 'This was changed after you opened it')),
    ).toBeNull();
    expect(ruleRefusalOf(new Error('network'))).toBeNull();
  });
});
