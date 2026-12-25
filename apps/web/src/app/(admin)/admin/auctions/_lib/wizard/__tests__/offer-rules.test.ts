import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  NEW_OFFER_RULES,
  durationOf,
  fieldProblemsOf,
  hasOfferRules,
  offerRulesInputOf,
  offerRulesRules,
  offerRulesValuesOf,
  lengthWords,
  priceRuleSummary,
  priceRulesProblem,
  protocolChangeOf,
  protocolInputOf,
  ruleMinutes,
  savedPriceRulesOf,
  showsOthers,
  withRuleAdded,
  withRuleChanged,
  withRuleMoved,
  withoutRule,
  type OfferRulesValues,
} from '../offer-rules';
import type { PriceWindow } from '../types';

const window = (patch: Partial<PriceWindow>): PriceWindow => ({
  id: 'w',
  type: 'STEP',
  duration: 'PT0S',
  value: '1000',
  maxValue: '',
  steps: [1, 2, 5],
  clockEveryMinutes: '1',
  clockStopAt: '',
  guardMin: '',
  guardMax: '',
  ...patch,
});

const STEPS_30_MIN = window({ id: 'w1', duration: 'PT30M' });
const TWO_PERCENT = window({ id: 'w2', type: 'PERCENT', value: '2', steps: [] });
const RANGE = window({ id: 'w3', type: 'RANGE', value: '2', maxValue: '5', steps: [] });

const OPEN: OfferRulesValues = {
  ...NEW_OFFER_RULES,
  mechanism: 'OPEN',
  offerVisibility: 'FULL',
  participantVisibility: 'ALIAS',
  rules: [STEPS_30_MIN, TWO_PERCENT],
};

// As the backend reads a saved open auction back (recorded: auction-offer-rules-open-200.json).
const SAVED: Auction = {
  ...auctionIn('DRAFT'),
  protocol: {
    mechanism: { OPEN: 'Open offers, each beating the standing price' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { PRICE: 'Nothing of other offers; afterwards the winning price' },
  },
  policies: [
    {
      id: 'p-win',
      type: { WINNER_DETERMINATION_POLICY: 'Winner Determination Policy' },
    },
    {
      id: 'p-prog',
      name: 'Price progression policy',
      type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
      policies: [
        {
          id: 'p-2',
          order: 2,
          type: {
            FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'Fixed Percentage Based Offer Price Policy',
          },
          windowDuration: 'PT0S',
          value: 2,
          jumpGuard: null,
        },
        {
          id: 'p-1',
          order: 1,
          type: { STEP_BASED_OFFER_PRICE_POLICY: 'Step Based Offer Price Policy' },
          windowDuration: 'PT30M',
          steps: [1, 2, 5],
          value: 1000,
        },
      ],
    },
  ] as Auction['policies'],
};

describe('whether the offer rules are set', () => {
  test('an auction has them once it has a protocol', () => {
    expect(hasOfferRules(auctionIn('DRAFT'))).toBe(false);
    expect(hasOfferRules(SAVED)).toBe(true);
  });
});

describe('what the form starts from', () => {
  test('nothing saved: an open auction, full offers, aliases, one rule of steps until the close', () => {
    const values = offerRulesValuesOf(auctionIn('DRAFT'));

    expect(values).toEqual(NEW_OFFER_RULES);
    expect(values).toMatchObject({
      mechanism: 'OPEN',
      offerVisibility: 'FULL',
      participantVisibility: 'ALIAS',
    });
    expect(values.rules).toHaveLength(1);
    expect(values.rules[0]).toMatchObject({ type: 'STEP', duration: 'PT0S' });
  });

  test('a saved auction: its protocol by name, and its price rules in the order they run', () => {
    expect(offerRulesValuesOf(SAVED)).toEqual({
      // An open auction holds nothing of a clock: those start as a new form's.
      ...NEW_OFFER_RULES,
      mechanism: 'OPEN',
      offerVisibility: 'PRICE',
      participantVisibility: 'HIDDEN',
      rules: [
        window({ id: 'p-1', type: 'STEP', duration: 'PT30M', value: '1000', steps: [1, 2, 5] }),
        window({ id: 'p-2', type: 'PERCENT', duration: 'PT0S', value: '2', steps: [] }),
      ],
    });
  });

  test('a saved range reads its two ends', () => {
    const ranged: Auction = {
      ...SAVED,
      policies: [
        {
          id: 'p-prog',
          type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
          policies: [
            {
              id: 'p-1',
              order: 1,
              type: {
                PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY:
                  'Percentage Range Based Offer Price Policy',
              },
              windowDuration: 'PT0S',
              min: 2,
              max: 5,
            },
          ],
        },
      ] as Auction['policies'],
    };

    expect(offerRulesValuesOf(ranged).rules).toEqual([
      window({ id: 'p-1', type: 'RANGE', value: '2', maxValue: '5', steps: [] }),
    ]);
  });
});

describe('who is shown', () => {
  test('only full offers ever show the other participants', () => {
    expect(showsOthers('FULL')).toBe(true);
    expect(showsOthers('PRICE')).toBe(false);
    expect(showsOthers('RANK')).toBe(false);
    expect(showsOthers('HIDDEN')).toBe(false);
  });

  test('with full offers the chosen way of showing them is sent', () => {
    expect(protocolInputOf({ ...OPEN, participantVisibility: 'PUBLIC' })).toEqual({
      mechanism: 'OPEN',
      offerVisibility: 'FULL',
      participantVisibility: 'PUBLIC',
    });
  });

  test.each(['PRICE', 'RANK', 'HIDDEN'] as const)(
    'with %s offers nobody is shown, whatever was chosen before: the pair the backend refuses is never sent',
    (offerVisibility) => {
      expect(
        protocolInputOf({ ...OPEN, offerVisibility, participantVisibility: 'PUBLIC' }),
      ).toEqual({ mechanism: 'OPEN', offerVisibility, participantVisibility: 'HIDDEN' });
    },
  );
});

describe('the first save of an open auction', () => {
  test('sends the protocol and the price rules numbered in their order, the last until the close', () => {
    expect(offerRulesInputOf({ ...OPEN, rules: [STEPS_30_MIN, RANGE] })).toEqual({
      protocol: { mechanism: 'OPEN', offerVisibility: 'FULL', participantVisibility: 'ALIAS' },
      priceProgressionPolicy: {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Price progression policy',
        policies: [
          {
            type: 'STEP_BASED_OFFER_PRICE_POLICY',
            order: 1,
            windowDuration: 'PT30M',
            value: 1000,
            steps: [1, 2, 5],
          },
          {
            type: 'PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY',
            order: 2,
            windowDuration: 'PT0S',
            min: 2,
            max: 5,
          },
        ],
      },
    });
  });

  test('the last rule runs until the close, whatever length it was given before it became the last', () => {
    const sent = offerRulesInputOf({ ...OPEN, rules: [{ ...TWO_PERCENT, duration: 'PT1H' }] });

    expect(sent.priceProgressionPolicy?.policies).toEqual([
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT0S',
        value: 2,
      },
    ]);
  });
});

describe('a later change of the protocol', () => {
  const saved = offerRulesValuesOf(SAVED);

  test('nothing changed: nothing is sent', () => {
    expect(protocolChangeOf(saved, saved)).toBeNull();
  });

  test('a changed choice sends the protocol whole', () => {
    expect(protocolChangeOf(saved, { ...saved, offerVisibility: 'RANK' })).toEqual({
      mechanism: 'OPEN',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
    });
  });

  test('a way of showing the others that does not count is no change', () => {
    expect(protocolChangeOf(saved, { ...saved, participantVisibility: 'PUBLIC' })).toBeNull();
  });
});

describe('the rules of the form', () => {
  const problemsOf = (values: OfferRulesValues) => {
    const checked = offerRulesRules.safeParse(values);
    return checked.success
      ? {}
      : Object.fromEntries(
          checked.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        );
  };

  test('an open auction with rules that hold is accepted', () => {
    expect(problemsOf(OPEN)).toEqual({});
  });

  test('an open auction needs a price rule', () => {
    expect(problemsOf({ ...OPEN, rules: [] })).toEqual({ rules: 'Add at least one price rule.' });
  });

  test('every rule needs an amount or a percentage above zero', () => {
    expect(priceRulesProblem([window({ value: '0' })])).toBe(
      'Rule 1: give a step or a percentage above zero.',
    );
    expect(priceRulesProblem([window({ value: '' })])).toBe(
      'Rule 1: give a step or a percentage above zero.',
    );
  });

  test('a range needs its upper end above its lower end', () => {
    expect(priceRulesProblem([window({ type: 'RANGE', value: '5', maxValue: '5' })])).toBe(
      'Rule 1: the upper end of the range must be above the lower end.',
    );
  });

  test('every rule before the last needs a length', () => {
    expect(priceRulesProblem([window({ duration: 'PT0S' }), TWO_PERCENT])).toBe(
      'Rule 1: give it a length, or remove the rules after it.',
    );
    expect(priceRulesProblem([STEPS_30_MIN, TWO_PERCENT])).toBeNull();
  });

  test('the price rules of an open auction are not held against a sealed or a clocked one', () => {
    expect(problemsOf({ ...OPEN, mechanism: 'SEALED', rules: [] })).toEqual({});
    // A clock is held to its own rules, which a new form does not fill in.
    expect(Object.keys(problemsOf({ ...OPEN, mechanism: 'CLOCKED', rules: [] }))).toEqual([
      'clockRules',
    ]);
  });
});

describe('the list of price rules as it is edited', () => {
  const lengths = (rules: PriceWindow[]) => rules.map((rule) => `${rule.id} ${rule.duration}`);

  test('a rule is added at the end: it runs until the close, and the one before it gets a length', () => {
    const added = withRuleAdded([STEPS_30_MIN, TWO_PERCENT], 'w9');

    expect(lengths(added)).toEqual(['w1 PT30M', 'w2 PT30M', 'w9 PT0S']);
    expect(added[2]).toMatchObject({ type: 'STEP' });
  });

  test('the first rule of an empty list runs until the close', () => {
    expect(lengths(withRuleAdded([], 'w9'))).toEqual(['w9 PT0S']);
  });

  test('a rule is taken out: the one that is last now runs until the close', () => {
    expect(lengths(withoutRule([STEPS_30_MIN, TWO_PERCENT], 'w2'))).toEqual(['w1 PT0S']);
  });

  test('the only rule cannot be taken out', () => {
    expect(withoutRule([TWO_PERCENT], 'w2')).toEqual([TWO_PERCENT]);
  });

  test('a rule moves up: the one that is last now runs until the close, the other gets a length', () => {
    expect(lengths(withRuleMoved([STEPS_30_MIN, TWO_PERCENT], 1, -1))).toEqual([
      'w2 PT30M',
      'w1 PT0S',
    ]);
  });

  test('a rule at the edge does not move', () => {
    const rules = [STEPS_30_MIN, TWO_PERCENT];

    expect(withRuleMoved(rules, 0, -1)).toEqual(rules);
    expect(withRuleMoved(rules, 1, 1)).toEqual(rules);
  });

  test('a rule is changed where it stands', () => {
    expect(withRuleChanged([STEPS_30_MIN, TWO_PERCENT], 'w2', { value: '3' })).toEqual([
      STEPS_30_MIN,
      { ...TWO_PERCENT, value: '3' },
    ]);
  });
});

describe('the jump guard: money limits on a move a percentage gives', () => {
  const guarded = (patch: Partial<PriceWindow>) => window({ ...TWO_PERCENT, ...patch });
  const sentRule = (rule: PriceWindow) =>
    offerRulesInputOf({ ...OPEN, rules: [rule] }).priceProgressionPolicy?.policies[0];

  test('is read from a saved rule, and a rule without one reads none', () => {
    const saved: Auction = {
      ...SAVED,
      policies: [
        {
          id: 'p-prog',
          type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
          policies: [
            {
              id: 'r1',
              order: 1,
              type: { FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY: 'Fixed Percentage' },
              windowDuration: 'PT1H',
              value: 2,
              jumpGuard: { max: 2000 },
            },
            {
              id: 'r2',
              order: 2,
              type: { PERCENTAGE_RANGE_BASED_OFFER_PRICE_POLICY: 'Percentage Range' },
              windowDuration: 'PT0S',
              min: 2,
              max: 5,
              jumpGuard: { min: 500, max: 3000 },
            },
          ],
        },
      ] as Auction['policies'],
    };

    expect(savedPriceRulesOf(saved)).toEqual([
      expect.objectContaining({ id: 'r1', guardMin: '', guardMax: '2000' }),
      expect.objectContaining({ id: 'r2', guardMin: '500', guardMax: '3000' }),
    ]);
    expect(savedPriceRulesOf(SAVED).every((rule) => rule.guardMax === '')).toBe(true);
  });

  test('a fixed percentage sends its largest move, and its smallest when given', () => {
    expect(sentRule(guarded({ guardMax: '2000' }))).toMatchObject({ jumpGuard: { max: 2000 } });
    expect(sentRule(guarded({ guardMin: '100', guardMax: '2000' }))).toMatchObject({
      jumpGuard: { min: 100, max: 2000 },
    });
  });

  test('a percentage range sends both ends of its guard', () => {
    expect(sentRule(window({ ...RANGE, guardMin: '500', guardMax: '3000' }))).toMatchObject({
      min: 2,
      max: 5,
      jumpGuard: { min: 500, max: 3000 },
    });
  });

  test('a rule without a guard sends none, and steps never send one', () => {
    expect(sentRule(TWO_PERCENT)).not.toHaveProperty('jumpGuard');
    expect(sentRule(RANGE)).not.toHaveProperty('jumpGuard');
    expect(sentRule(window({ guardMax: '2000' }))).not.toHaveProperty('jumpGuard');
  });

  test.each([
    [
      'a smallest move without a largest',
      guarded({ guardMin: '100' }),
      'Rule 1: Jump guard max is required.',
    ],
    [
      'a largest move below the smallest',
      guarded({ guardMin: '3000', guardMax: '500' }),
      'Rule 1: Jump guard max must not be less than min.',
    ],
    [
      'a range with a largest move only',
      window({ ...RANGE, guardMax: '3000' }),
      'Rule 1: Jump guard min is required for a percentage range.',
    ],
    [
      'a range with a smallest move only',
      window({ ...RANGE, guardMin: '500' }),
      'Rule 1: Jump guard max is required.',
    ],
    [
      'an amount of zero',
      guarded({ guardMax: '0' }),
      'Rule 1: Jump guard amounts must be above zero.',
    ],
  ])('%s is said before anything is sent', (_case, rule, problem) => {
    expect(priceRulesProblem([rule])).toBe(problem);
  });

  test('a guard with both ends, and one with a largest move only on a fixed percentage, hold', () => {
    expect(priceRulesProblem([guarded({ guardMax: '2000' })])).toBeNull();
    expect(priceRulesProblem([window({ ...RANGE, guardMin: '500', guardMax: '500' })])).toBeNull();
  });

  test('steps ignore what a guard field still holds from another kind', () => {
    expect(priceRulesProblem([window({ guardMin: '9', guardMax: '1' })])).toBeNull();
  });
});

describe('the rules of steps', () => {
  test('need at least one multiple', () => {
    expect(priceRulesProblem([window({ steps: [] })])).toBe(
      'Rule 1: allow at least one multiple of the step.',
    );
  });
});

describe('a rule in one line', () => {
  test('steps: the amount, the multiples, the length', () => {
    expect(priceRuleSummary(STEPS_30_MIN, '₹', false)).toBe(
      'Steps of ₹1,000 (1, 2 or 5 steps), for 30 minutes',
    );
    expect(priceRuleSummary(window({ value: '500', steps: [1] }), '₹', true)).toBe(
      'Steps of ₹500 (1 step), until the close',
    );
  });

  test('a fixed percentage, with what its guard caps', () => {
    expect(priceRuleSummary(window({ ...TWO_PERCENT, guardMax: '2000' }), '₹', true)).toBe(
      '2% per offer, at most ₹2,000, until the close',
    );
    expect(priceRuleSummary(window({ ...TWO_PERCENT, duration: 'PT1H' }), '₹', false)).toBe(
      '2% per offer, for 1 hour',
    );
  });

  test('a percentage range, with both ends of its guard', () => {
    expect(
      priceRuleSummary(
        window({ ...RANGE, duration: 'PT1H30M', guardMin: '500', guardMax: '3000' }),
        '₹',
        false,
      ),
    ).toBe('2% to 5% per offer, between ₹500 and ₹3,000, for 1 hour 30 minutes');
  });
});

describe('an amount in a currency without a sign', () => {
  test('stands apart from the currency’s code', () => {
    expect(priceRuleSummary(window({ value: '500', steps: [1] }), 'AED', true)).toBe(
      'Steps of AED 500 (1 step), until the close',
    );
  });
});

describe('the length of a rule', () => {
  test('is written from hours and minutes, and read back as minutes', () => {
    expect(durationOf('1', '30')).toBe('PT1H30M');
    expect(durationOf('0', '45')).toBe('PT45M');
    expect(durationOf('2', '')).toBe('PT2H');
    expect(durationOf('', '')).toBe('PT0S');
    expect(ruleMinutes(window({ duration: 'PT1H30M' }))).toBe(90);
  });

  test('is said in words', () => {
    expect(lengthWords(1)).toBe('1 minute');
    expect(lengthWords(30)).toBe('30 minutes');
    expect(lengthWords(60)).toBe('1 hour');
    expect(lengthWords(150)).toBe('2 hours 30 minutes');
  });
});

describe('what the backend refuses, by the field it is shown at', () => {
  const violation = (property: string, message: string) => ({
    code: '400',
    message,
    details: `Invalid value for property ${property}`,
  });

  test('who is shown without full offers: at how the others are shown', () => {
    const refusal = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        violation(
          'protocol.identityShownOnlyWithFullOffers',
          'participantVisibility can be PUBLIC or ALIAS only with offerVisibility FULL',
        ),
      ],
    );

    expect(fieldProblemsOf(refusal)).toEqual([
      {
        field: 'participantVisibility',
        message: 'participantVisibility can be PUBLIC or ALIAS only with offerVisibility FULL',
      },
    ]);
  });

  test('anything about the price rules: at the rules', () => {
    const refusal = refused(
      400,
      'method-argument-not-valid-exception',
      'Request validation failed',
      [
        violation('priceProgressionPolicy.policies[1].value', 'Value must be greater than 0'),
        violation(
          'offerRulesPolicyForMechanism',
          'Send the offer rules the chosen mechanism takes',
        ),
      ],
    );

    expect(fieldProblemsOf(refusal).map((problem) => problem.field)).toEqual(['rules', 'rules']);
  });

  test.each([
    'price-progression-policy-malformed',
    'price-rule-policies-exceed-schedule',
    'policy-amount-too-precise',
  ])('%s: the backend’s sentence at the rules', (code) => {
    const refusal = refused(
      409,
      code,
      'The price rule policies before the last one run 1 Hour 30 Minutes',
    );

    expect(fieldProblemsOf(refusal)).toEqual([
      {
        field: 'rules',
        message: 'The price rule policies before the last one run 1 Hour 30 Minutes',
      },
    ]);
  });

  test('anything else has no field', () => {
    expect(
      fieldProblemsOf(refused(409, 'offer-rules-already-set', 'Auction already has offer rules')),
    ).toEqual([]);
    expect(fieldProblemsOf(new Error('offline'))).toEqual([]);
  });
});
