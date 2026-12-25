import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import { FIRST_CLOCK_RULE } from '../clock';
import {
  NEW_SAVED_CLOCK_RULE,
  NEW_SAVED_RULE,
  clockRulesToRename,
  progressionInputOf,
  placesForNewRule,
  previewNameAt,
  rulesToDescribe,
  savedRuleSummary,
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

describe('a saved clock rule, on its own', () => {
  const clockRule = (patch: Partial<PriceWindow>): PriceWindow => ({
    ...FIRST_CLOCK_RULE,
    duration: 'PT30M',
    value: '500',
    clockStopAt: '8000',
    ...patch,
  });
  const FIRST = clockRule({ id: 'c1', name: 'Clock rule 1' });
  const SECOND = clockRule({ id: 'c2', name: 'Clock rule 2', duration: 'PT20M' });
  const LAST = clockRule({ id: 'c3', name: 'Clock rule 3', duration: 'PT0S' });

  test('is sent whole at its place, under the name that says the place', () => {
    expect(ruleInputAt(FIRST, 1, false)).toEqual({
      type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
      name: 'Clock rule 1',
      order: 1,
      windowDuration: 'PT30M',
      basis: 'AMOUNT_BASED',
      value: 500,
      duration: 'PT10M',
      thresholdPrice: 8000,
    });
    expect(ruleInputAt(LAST, 3, true)).toEqual(
      expect.objectContaining({ name: 'Clock rule 3', order: 3, windowDuration: 'PT0S' }),
    );
  });

  test('is checked as a clock rule, under the name the screen gives it', () => {
    expect(ruleProblemOf(FIRST, 'Rule 1', false)).toBeNull();
    expect(ruleProblemOf(clockRule({ clockTick: 'PT3S' }), 'Rule 1', false)).toBe(
      'Rule 1: the price must stand for at least 5 seconds between two ticks.',
    );
    expect(ruleProblemOf(clockRule({ clockStopAt: '' }), 'New rule', false)).toBe(
      'New rule: give the price the clock stops at, above zero.',
    );
  });

  test('is said in one line as a clock rule, an open rule as an open one', () => {
    expect(savedRuleSummary(LAST, '₹', true, { falls: true })).toBe(
      'Drops ₹500 every 10 minutes, down to a floor of ₹8,000, until the close',
    );
    expect(savedRuleSummary(rule({ duration: 'PT30M' }), '₹', false, { falls: true })).toBe(
      'Steps of ₹1,000 (1, 2 or 5 steps), for 30 minutes',
    );
  });

  test('a new one starts with a length: it goes before the last', () => {
    expect(NEW_SAVED_CLOCK_RULE).toMatchObject({ type: 'CLOCK', duration: 'PT30M' });
    expect(ruleProblemOf(NEW_SAVED_CLOCK_RULE, 'New rule', false)).toBe(
      'New rule: give an amount or a percentage above zero.',
    );
  });

  describe('keeps a name that says its place: the backend calls a rule by it', () => {
    test('after an add, the rules behind the new one are renamed', () => {
      // A new rule went to place 2; it was sent under its own name already.
      expect(clockRulesToRename([FIRST, null, SECOND, LAST])).toEqual([
        {
          ruleId: 'c2',
          rule: expect.objectContaining({
            name: 'Clock rule 3',
            order: 3,
            windowDuration: 'PT20M',
          }),
        },
        {
          ruleId: 'c3',
          rule: expect.objectContaining({ name: 'Clock rule 4', order: 4, windowDuration: 'PT0S' }),
        },
      ]);
    });

    test('after a delete, the rules behind the gap are renamed', () => {
      expect(clockRulesToRename([SECOND, LAST])).toEqual([
        { ruleId: 'c2', rule: expect.objectContaining({ name: 'Clock rule 1', order: 1 }) },
        {
          ruleId: 'c3',
          rule: expect.objectContaining({ name: 'Clock rule 2', order: 2, windowDuration: 'PT0S' }),
        },
      ]);
    });

    test('the last one deleted renames nothing', () => {
      // The last was deleted: the one before it keeps its name and its place.
      expect(clockRulesToRename([FIRST, SECOND])).toEqual([]);
    });

    test('a rule of an open auction has no name of its place, and is left alone', () => {
      expect(clockRulesToRename([rule({ id: 'r1' }), null, LAST])).toEqual([]);
      expect(clockRulesToRename([rule({ id: 'r1' }), FIRST])).toEqual([
        { ruleId: 'c1', rule: expect.objectContaining({ name: 'Clock rule 2', order: 2 }) },
      ]);
    });
  });

  test('a rule of another mechanism is refused in the backend’s sentence', () => {
    const detail = 'Step Based Offer Price Policy does not apply to Clocked auctions';
    expect(ruleRefusalOf(refused(409, 'policy-not-for-mechanism', detail))).toBe(detail);
  });
});

describe('the first rule of an auction that holds no price rules', () => {
  test('is sent as a price progression of its own, until the close', () => {
    expect(progressionInputOf(rule({ duration: 'PT30M' }))).toEqual({
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        {
          type: 'STEP_BASED_OFFER_PRICE_POLICY',
          order: 1,
          windowDuration: 'PT0S',
          value: 1000,
          steps: [1, 2, 5],
        },
      ],
    });
  });

  test('a clock rule makes a clock’s progression, under the name of its place', () => {
    const clockRule = { ...FIRST_CLOCK_RULE, value: '500', clockStopAt: '8000' };

    expect(progressionInputOf(clockRule)).toEqual({
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Clock',
      policies: [
        expect.objectContaining({ name: 'Clock rule 1', order: 1, windowDuration: 'PT0S' }),
      ],
    });
  });

  test('a policy the auction needs is not deleted, in the backend’s sentence', () => {
    const detail =
      'Price Progression Policy is required in Offer rules: update it instead of deleting it';
    expect(ruleRefusalOf(refused(409, 'required-policy-delete-not-allowed', detail))).toBe(detail);
  });
});

describe('the rules as they are described', () => {
  test('are one price progression, each rule under the name of its place', () => {
    const rules = [
      rule({ id: 'a', duration: 'PT30M', value: '500' }),
      rule({ id: 'b', type: 'PERCENT', value: '5', duration: 'PT1H' }),
    ];

    expect(rulesToDescribe(rules)).toEqual({
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        { ...ruleInputAt(rules[0]!, 1, false), name: 'Rule 1' },
        { ...ruleInputAt(rules[1]!, 2, true), name: 'Rule 2' },
      ],
    });
    expect(previewNameAt(1)).toBe('Rule 2');
  });

  test('carry a name each, also where two are of one kind: the answer is read by name', () => {
    const names = rulesToDescribe([rule({ id: 'a' }), rule({ id: 'b' })])?.policies?.map(
      (policy) => policy.name,
    );

    expect(names).toEqual(['Rule 1', 'Rule 2']);
  });

  test('leave out a rule the form finds wrong, and keep the others at their names', () => {
    const rules = [
      rule({ id: 'a', value: '' }),
      rule({ id: 'b', value: '250', duration: 'PT45M' }),
      rule({ id: 'c', value: '100' }),
    ];

    const described = rulesToDescribe(rules);

    // The orders go 1, 2 without a gap; each rule runs as long as it would in the whole list.
    expect(described?.policies).toEqual([
      { ...ruleInputAt(rules[1]!, 1, false), name: 'Rule 2' },
      { ...ruleInputAt(rules[2]!, 2, true), name: 'Rule 3' },
    ]);
  });

  test('are clock rules under the same names, in a progression called a clock', () => {
    const described = rulesToDescribe([
      { ...NEW_SAVED_CLOCK_RULE, value: '100', clockStopAt: '5000' },
    ]);

    expect(described?.name).toBe('Clock');
    expect(described?.policies?.[0]).toMatchObject({
      type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
      name: 'Rule 1',
      order: 1,
      windowDuration: 'PT0S',
    });
  });

  test('are nothing while no rule can be sent', () => {
    expect(rulesToDescribe([])).toBeNull();
    expect(rulesToDescribe([rule({ value: '' })])).toBeNull();
  });
});
