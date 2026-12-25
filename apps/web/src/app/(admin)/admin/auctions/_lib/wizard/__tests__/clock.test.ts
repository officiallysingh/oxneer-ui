import type { Auction } from '@oxneer/api';

import { auctionIn, refused } from '../../../testing/auction-testing';
import {
  FIRST_CLOCK_RULE,
  clockMoveOf,
  clockMoveOfAuction,
  clockRuleInputOf,
  clockRuleProblem,
  clockRuleSummary,
  clockRulesProblem,
  responseTimeProblem,
} from '../clock';
import {
  NEW_OFFER_RULES,
  fieldProblemsOf,
  offerRulesInputOf,
  offerRulesRules,
  offerRulesValuesOf,
  protocolChangeOf,
  protocolInputOf,
  protocolOnlyRules,
  type OfferRulesValues,
} from '../offer-rules';
import { mapAuctionToWizardState } from '../editWizardMapping';
import { secondsOf, shortTimeOf, timeWords } from '../rule-words';
import { windowSummary } from '../summary';
import type { PriceWindow } from '../types';

const clockRule = (patch: Partial<PriceWindow> = {}): PriceWindow => ({
  ...FIRST_CLOCK_RULE,
  value: '500',
  clockStopAt: '8000',
  ...patch,
});

const FALLS = { falls: true };
const RISES = { falls: false };

const FIRST_ACCEPTANCE: OfferRulesValues = {
  ...NEW_OFFER_RULES,
  mechanism: 'CLOCKED',
  offerVisibility: 'RANK',
  clockFormat: 'FIRST_ACCEPTANCE',
  onThreshold: 'HOLD',
  clockRules: [clockRule()],
};
const LAST_REMAINING: OfferRulesValues = {
  ...FIRST_ACCEPTANCE,
  clockFormat: 'LAST_REMAINING',
  responseTime: 'PT1M',
  clockRules: [clockRule({ clockStopAt: '12000' })],
};

// As the backend reads a saved clock back (recorded: auction-clock-first-acceptance-200.json).
const SAVED_FIRST_ACCEPTANCE: Auction = {
  ...auctionIn('DRAFT'),
  direction: { FORWARD: 'Forward/Ascending Price - Sell side' },
  protocol: {
    mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
    format: {
      FIRST_ACCEPTANCE: "The price moves in the participants' favour; the first to accept it wins",
    },
    onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  },
  policies: [
    {
      id: 'p-prog',
      name: 'Clock',
      type: { PRICE_PROGRESSION_POLICY: 'Price Progression Policy' },
      policies: [
        {
          id: 'c-2',
          name: 'Clock rule 2',
          order: 2,
          type: { CLOCK_BASED_PRICE_CHANGE_POLICY: 'Clock Based Price Change Policy' },
          windowDuration: 'PT0S',
          basis: 'PERCENTAGE_BASED',
          value: 2,
          duration: 'PT5M',
          thresholdPrice: 6000,
        },
        {
          id: 'c-1',
          name: 'Clock rule 1',
          order: 1,
          type: { CLOCK_BASED_PRICE_CHANGE_POLICY: 'Clock Based Price Change Policy' },
          windowDuration: 'PT30M',
          basis: 'AMOUNT_BASED',
          value: 500,
          duration: 'PT10M',
          thresholdPrice: 8000,
        },
      ],
    },
  ],
} as unknown as Auction;

const SAVED_LAST_REMAINING: Auction = {
  ...SAVED_FIRST_ACCEPTANCE,
  protocol: {
    mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
    format: {
      LAST_REMAINING: 'The price moves against the participants; the last one still in wins',
    },
    responseTime: 'PT1M30S',
    participantVisibility: { HIDDEN: 'Nothing of who the others are' },
    offerVisibility: { RANK: "Only the participant's own rank; never the winning price" },
  },
} as unknown as Auction;

describe('a short time, as a tick and a response time are', () => {
  test('is read in seconds', () => {
    expect(secondsOf('PT10M')).toBe(600);
    expect(secondsOf('PT1M30S')).toBe(90);
    expect(secondsOf('PT5S')).toBe(5);
    expect(secondsOf('PT1H')).toBe(3600);
    expect(secondsOf('')).toBe(0);
    expect(secondsOf('ten minutes')).toBe(0);
  });

  test('is written from minutes and seconds', () => {
    expect(shortTimeOf('10', '0')).toBe('PT10M');
    expect(shortTimeOf('1', '30')).toBe('PT1M30S');
    expect(shortTimeOf('0', '5')).toBe('PT5S');
    expect(shortTimeOf('', '45')).toBe('PT45S');
    expect(shortTimeOf('0', '')).toBe('PT0S');
  });

  test('is said in words', () => {
    expect(timeWords(600)).toBe('10 minutes');
    expect(timeWords(90)).toBe('1 minute 30 seconds');
    expect(timeWords(15)).toBe('15 seconds');
    expect(timeWords(3600)).toBe('1 hour');
    expect(timeWords(5400)).toBe('1 hour 30 minutes');
    expect(timeWords(1)).toBe('1 second');
  });
});

describe('which way a clock moves', () => {
  test('a first acceptance clock moves in the participants’ favour', () => {
    expect(clockMoveOf('FIRST_ACCEPTANCE', 'FORWARD')).toEqual(FALLS);
    expect(clockMoveOf('FIRST_ACCEPTANCE', 'REVERSE')).toEqual(RISES);
  });

  test('a last remaining clock moves against them', () => {
    expect(clockMoveOf('LAST_REMAINING', 'FORWARD')).toEqual(RISES);
    expect(clockMoveOf('LAST_REMAINING', 'REVERSE')).toEqual(FALLS);
  });

  test('is read from a saved auction: its direction and its format', () => {
    expect(clockMoveOfAuction(SAVED_FIRST_ACCEPTANCE)).toEqual(FALLS);
    expect(clockMoveOfAuction(SAVED_LAST_REMAINING)).toEqual(RISES);
  });

  test('an auction that tells no direction is taken as forward', () => {
    expect(
      clockMoveOfAuction({ ...SAVED_FIRST_ACCEPTANCE, direction: undefined } as unknown as Auction),
    ).toEqual(FALLS);
  });
});

describe('what is wrong with a clock rule', () => {
  test('nothing, when it moves the price, at a tick of five seconds or more, to a threshold', () => {
    expect(clockRuleProblem(clockRule(), true)).toBeNull();
    expect(clockRuleProblem(clockRule({ clockTick: 'PT5S' }), true)).toBeNull();
  });

  test.each([
    [{ value: '' }, 'give an amount or a percentage above zero.'],
    [{ value: '0' }, 'give an amount or a percentage above zero.'],
    [{ clockTick: 'PT4S' }, 'the price must stand for at least 5 seconds between two ticks.'],
    [{ clockTick: 'PT0S' }, 'the price must stand for at least 5 seconds between two ticks.'],
    [{ clockStopAt: '' }, 'give the price the clock stops at, above zero.'],
    [{ clockStopAt: '0' }, 'give the price the clock stops at, above zero.'],
  ])('%j: %s', (patch, problem) => {
    expect(clockRuleProblem(clockRule(patch), true)).toBe(problem);
  });

  test('a rule before the last needs a length', () => {
    expect(clockRuleProblem(clockRule({ duration: 'PT0S' }), false)).toBe(
      'give it a length, or remove the rules after it.',
    );
    expect(clockRuleProblem(clockRule({ duration: 'PT30M' }), false)).toBeNull();
  });

  test('the first problem of the list is said with the rule’s place', () => {
    const rules = [clockRule({ id: 'c1', duration: 'PT30M' }), clockRule({ id: 'c2', value: '0' })];
    expect(clockRulesProblem(rules)).toBe('Rule 2: give an amount or a percentage above zero.');
    expect(clockRulesProblem([clockRule()])).toBeNull();
    expect(clockRulesProblem([])).toBe('Add at least one clock rule.');
  });
});

describe('the response time of a last remaining clock', () => {
  test('is at least fifteen seconds, in the backend’s sentence', () => {
    expect(responseTimeProblem('PT15S')).toBeNull();
    expect(responseTimeProblem('PT1M')).toBeNull();
    expect(responseTimeProblem('PT14S')).toBe(
      'The response time of a clock must be at least 15 seconds',
    );
    expect(responseTimeProblem('PT0S')).toBe(
      'The response time of a clock must be at least 15 seconds',
    );
  });
});

describe('a clock rule in one line', () => {
  test('an amount that falls to a floor, for a while', () => {
    expect(clockRuleSummary(clockRule({ duration: 'PT30M' }), '₹', false, FALLS)).toBe(
      'Drops ₹500 every 10 minutes, down to a floor of ₹8,000, for 30 minutes',
    );
  });

  test('a percentage that rises to a ceiling, until the close', () => {
    const rule = clockRule({
      clockBasis: 'PERCENTAGE_BASED',
      value: '2',
      clockTick: 'PT1M30S',
      clockStopAt: '12000',
    });
    expect(clockRuleSummary(rule, '₹', true, RISES)).toBe(
      'Rises 2% every 1 minute 30 seconds, up to a ceiling of ₹12,000, until the close',
    );
  });
});

describe('a clock rule as it is sent', () => {
  test('carries its name, its place, the tick and the threshold', () => {
    expect(clockRuleInputOf(clockRule({ duration: 'PT30M' }), 0, false)).toEqual({
      type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
      name: 'Clock rule 1',
      order: 1,
      windowDuration: 'PT30M',
      basis: 'AMOUNT_BASED',
      value: 500,
      duration: 'PT10M',
      thresholdPrice: 8000,
    });
  });

  test('the last one runs until the close, whatever length it held', () => {
    const sent = clockRuleInputOf(clockRule({ duration: 'PT30M' }), 1, true);
    expect(sent).toEqual(expect.objectContaining({ order: 2, windowDuration: 'PT0S' }));
  });
});

describe('the protocol of a clock', () => {
  test('a first acceptance clock sends what happens at the threshold, and no response time', () => {
    expect(protocolInputOf(FIRST_ACCEPTANCE)).toEqual({
      mechanism: 'CLOCKED',
      format: 'FIRST_ACCEPTANCE',
      onThreshold: 'HOLD',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
    });
  });

  test('a last remaining clock sends its response time, and nothing of the threshold', () => {
    expect(protocolInputOf(LAST_REMAINING)).toEqual({
      mechanism: 'CLOCKED',
      format: 'LAST_REMAINING',
      responseTime: 'PT1M',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
    });
  });

  test('an open auction sends nothing of a clock', () => {
    expect(protocolInputOf({ ...FIRST_ACCEPTANCE, mechanism: 'OPEN' })).toEqual({
      mechanism: 'OPEN',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
    });
  });

  test('a changed setting is a changed protocol, sent whole', () => {
    expect(protocolChangeOf(FIRST_ACCEPTANCE, FIRST_ACCEPTANCE)).toBeNull();
    expect(
      protocolChangeOf(FIRST_ACCEPTANCE, { ...FIRST_ACCEPTANCE, onThreshold: 'CLOSE' }),
    ).toEqual(expect.objectContaining({ format: 'FIRST_ACCEPTANCE', onThreshold: 'CLOSE' }));
    // What a first acceptance clock does not send is no change of it.
    expect(
      protocolChangeOf(FIRST_ACCEPTANCE, { ...FIRST_ACCEPTANCE, responseTime: 'PT2M' }),
    ).toBeNull();
  });
});

describe('the first save of a clock', () => {
  test('sends the protocol with the clock rules as the price progression', () => {
    const values = {
      ...FIRST_ACCEPTANCE,
      clockRules: [
        clockRule({ id: 'c1', duration: 'PT30M' }),
        clockRule({
          id: 'c2',
          clockBasis: 'PERCENTAGE_BASED',
          value: '2',
          clockTick: 'PT5M',
          clockStopAt: '6000',
        }),
      ],
    };

    expect(offerRulesInputOf(values)).toEqual({
      protocol: protocolInputOf(values),
      priceProgressionPolicy: {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Clock',
        policies: [
          expect.objectContaining({ name: 'Clock rule 1', order: 1, windowDuration: 'PT30M' }),
          {
            type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
            name: 'Clock rule 2',
            order: 2,
            windowDuration: 'PT0S',
            basis: 'PERCENTAGE_BASED',
            value: 2,
            duration: 'PT5M',
            thresholdPrice: 6000,
          },
        ],
      },
    });
  });

  const problemsOf = (values: OfferRulesValues) => {
    const checked = offerRulesRules.safeParse(values);
    return checked.success
      ? []
      : checked.error.issues.map((issue) => [issue.path.join('.'), issue.message]);
  };

  test('is held back by a clock rule that cannot run, said at the clock rules', () => {
    expect(problemsOf(FIRST_ACCEPTANCE)).toEqual([]);
    expect(
      problemsOf({ ...FIRST_ACCEPTANCE, clockRules: [clockRule({ clockTick: 'PT3S' })] }),
    ).toEqual([
      ['clockRules', 'Rule 1: the price must stand for at least 5 seconds between two ticks.'],
    ]);
  });

  test('is held back by a response time under fifteen seconds, for a last remaining clock only', () => {
    expect(problemsOf({ ...LAST_REMAINING, responseTime: 'PT10S' })).toEqual([
      ['responseTime', 'The response time of a clock must be at least 15 seconds'],
    ]);
    expect(problemsOf({ ...FIRST_ACCEPTANCE, responseTime: 'PT10S' })).toEqual([]);
  });

  test('the price rules of an open auction are not held against a clock', () => {
    expect(problemsOf({ ...FIRST_ACCEPTANCE, rules: [] })).toEqual([]);
  });

  test('a later change of the protocol checks the response time too', () => {
    const checked = protocolOnlyRules.safeParse({ ...LAST_REMAINING, responseTime: 'PT10S' });
    expect(checked.success).toBe(false);
    expect(protocolOnlyRules.safeParse(LAST_REMAINING).success).toBe(true);
  });
});

describe('a saved clock, as the form is filled with it', () => {
  test('first acceptance: the format, what happens at the threshold and the rules in their order', () => {
    const values = offerRulesValuesOf(SAVED_FIRST_ACCEPTANCE);

    expect(values).toEqual(
      expect.objectContaining({
        mechanism: 'CLOCKED',
        clockFormat: 'FIRST_ACCEPTANCE',
        onThreshold: 'HOLD',
        offerVisibility: 'RANK',
        participantVisibility: 'HIDDEN',
      }),
    );
    expect(values.clockRules).toEqual([
      expect.objectContaining({
        id: 'c-1',
        type: 'CLOCK',
        duration: 'PT30M',
        clockBasis: 'AMOUNT_BASED',
        value: '500',
        clockTick: 'PT10M',
        clockStopAt: '8000',
      }),
      expect.objectContaining({
        id: 'c-2',
        duration: 'PT0S',
        clockBasis: 'PERCENTAGE_BASED',
        value: '2',
        clockTick: 'PT5M',
        clockStopAt: '6000',
      }),
    ]);
  });

  test('last remaining: its response time', () => {
    expect(offerRulesValuesOf(SAVED_LAST_REMAINING)).toEqual(
      expect.objectContaining({ clockFormat: 'LAST_REMAINING', responseTime: 'PT1M30S' }),
    );
  });

  test('what is read is what would be sent: nothing has changed', () => {
    const values = offerRulesValuesOf(SAVED_LAST_REMAINING);
    expect(protocolChangeOf(values, values)).toBeNull();
    expect(protocolInputOf(values)).toEqual({
      mechanism: 'CLOCKED',
      format: 'LAST_REMAINING',
      responseTime: 'PT1M30S',
      offerVisibility: 'RANK',
      participantVisibility: 'HIDDEN',
    });
  });
});

describe('what the backend refuses of a clock, by the field it is shown at', () => {
  const violation = (property: string, message: string) => ({
    code: '400',
    message,
    details: `Invalid value for property ${property}`,
  });
  const invalid = (...violations: unknown[]) =>
    refused(400, 'method-argument-not-valid-exception', 'Request validation failed', violations);

  test('the format and its settings at their rows', () => {
    const refusal = invalid(
      violation('protocol.format', 'must not be null'),
      violation('protocol.thresholdActionOfFirstAcceptance', 'onThreshold is required'),
      violation('protocol.responseTimeAtLeastFifteenSeconds', 'At least 15 seconds'),
      violation('protocol.responseTimeOfLastRemaining', 'responseTime is required'),
    );

    expect(fieldProblemsOf(refusal, 'CLOCKED').map((problem) => problem.field)).toEqual([
      'clockFormat',
      'onThreshold',
      'responseTime',
      'responseTime',
    ]);
  });

  test('a rule of the clock at the clock rules, and of an open auction at its price rules', () => {
    const refusal = invalid(
      violation(
        'priceProgressionPolicy.policies[].tickAtLeastFiveSeconds',
        'The price of a clock must stand for at least 5 seconds between two ticks',
      ),
    );

    expect(fieldProblemsOf(refusal, 'CLOCKED')).toEqual([
      {
        field: 'clockRules',
        message: 'The price of a clock must stand for at least 5 seconds between two ticks',
      },
    ]);
    expect(fieldProblemsOf(refusal, 'OPEN')[0]?.field).toBe('rules');
  });

  test('an amount with too many decimals at the clock rules, in the backend’s sentence', () => {
    const detail =
      'The amount ₹500.005 of Clock rule 1 has more decimals than the currency allows (2)';
    expect(fieldProblemsOf(refused(409, 'policy-amount-too-precise', detail), 'CLOCKED')).toEqual([
      { field: 'clockRules', message: detail },
    ]);
  });
});

describe('a saved clock rule on the timeline and in the summary panel', () => {
  // The panel still reads the auction through the old wizard's mapping.
  const policies = SAVED_FIRST_ACCEPTANCE.policies as never;
  const windows = mapAuctionToWizardState(SAVED_FIRST_ACCEPTANCE as never, policies).state.offer
    .clockWindows;

  test('says what the rule moves by and its tick', () => {
    const byPlace = [...windows].sort((one, other) => one.id.localeCompare(other.id));
    expect(byPlace.map((one) => windowSummary(one, '₹'))).toEqual(['₹500 / 10 min', '2% / 5 min']);
  });

  test('a tick in seconds is said in seconds', () => {
    expect(windowSummary(clockRule({ clockTick: 'PT30S' }), '₹')).toBe('₹500 / 30 s');
  });
});
