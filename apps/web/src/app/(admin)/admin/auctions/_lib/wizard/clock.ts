/**
 * A clocked auction (brief B2, "Clocked: clock rules plus format settings"; setup guide, "Clocked,
 * first acceptance" and "Clocked, last remaining"): its format with the one setting that format
 * takes, and the clock rules, which say by how much the price moves at each tick and where it stops.
 */
import { nameOf, type Auction, type PriceRulePolicyInput } from '@oxneer/api';

import { amountWith, secondsOf, timeWords } from './rule-words';
import type { PriceWindow } from './types';

export const CLOCK_FORMATS = ['FIRST_ACCEPTANCE', 'LAST_REMAINING'] as const;
export type ClockFormatName = (typeof CLOCK_FORMATS)[number];

export const THRESHOLD_ACTIONS = ['HOLD', 'CLOSE'] as const;
export type ThresholdActionName = (typeof THRESHOLD_ACTIONS)[number];

export type ClockBasisName = NonNullable<PriceWindow['clockBasis']>;

/** The backend's minimums: a price stands for five seconds, and can be confirmed for fifteen. */
export const SHORTEST_TICK_SECONDS = 5;
export const SHORTEST_RESPONSE_SECONDS = 15;

/** What a new clock rule starts as: an amount every ten minutes, until the close. */
export const FIRST_CLOCK_RULE: PriceWindow = {
  id: 'clock-rule-1',
  type: 'CLOCK',
  duration: 'PT0S',
  value: '',
  maxValue: '',
  steps: [],
  clockEveryMinutes: '10',
  clockStopAt: '',
  clockBasis: 'AMOUNT_BASED',
  clockTick: 'PT10M',
  guardMin: '',
  guardMax: '',
};

// ---------- which way the clock moves

/** Whether the clock's price falls (to a floor) or rises (to a ceiling). */
export interface ClockMove {
  falls: boolean;
}

/**
 * A first acceptance clock moves the price in the participants' favour, a last remaining one
 * against them: so it falls where the two agree (first acceptance of a sale, last remaining of a
 * purchase) and rises otherwise.
 */
export function clockMoveOf(format: ClockFormatName, direction: 'FORWARD' | 'REVERSE'): ClockMove {
  const inTheirFavour = format === 'FIRST_ACCEPTANCE';
  const isSale = direction === 'FORWARD';
  return { falls: inTheirFavour === isSale };
}

/** Whether the auction sells (forward) or buys (reverse). One that tells no direction sells. */
export function directionOfAuction(auction: Auction): 'FORWARD' | 'REVERSE' {
  const direction: string = auction.direction ? nameOf(auction.direction) : '';
  return direction === 'REVERSE' ? 'REVERSE' : 'FORWARD';
}

/** The way a saved clock moves. */
export function clockMoveOfAuction(auction: Auction): ClockMove {
  const protocol = auction.protocol;
  const held: string =
    protocol && 'format' in protocol && protocol.format ? nameOf(protocol.format) : '';
  const format = CLOCK_FORMATS.find((one) => one === held) ?? 'FIRST_ACCEPTANCE';
  return clockMoveOf(format, directionOfAuction(auction));
}

/** "floor" of a price that falls, "ceiling" of one that rises. */
export const limitOf = (move: ClockMove): 'floor' | 'ceiling' => (move.falls ? 'floor' : 'ceiling');

// ---------- the form's own rules

/** The tick of a clock rule in seconds: how long each price stands. */
export function tickSecondsOf(rule: PriceWindow): number {
  return secondsOf(rule.clockTick ?? '');
}

/** What is wrong with one clock rule, without its place in the list. */
export function clockRuleProblem(rule: PriceWindow, isLast: boolean): string | null {
  if (!(parseFloat(rule.value) > 0)) return 'give an amount or a percentage above zero.';
  if (tickSecondsOf(rule) < SHORTEST_TICK_SECONDS) {
    return `the price must stand for at least ${SHORTEST_TICK_SECONDS} seconds between two ticks.`;
  }
  if (!(parseFloat(rule.clockStopAt) > 0)) return 'give the price the clock stops at, above zero.';
  if (!isLast && secondsOf(rule.duration) <= 0) {
    return 'give it a length, or remove the rules after it.';
  }
  return null;
}

/** What is wrong with the clock rules, or null. The first problem is said. */
export function clockRulesProblem(rules: readonly PriceWindow[]): string | null {
  if (rules.length === 0) return 'Add at least one clock rule.';
  for (const [index, rule] of rules.entries()) {
    const problem = clockRuleProblem(rule, index === rules.length - 1);
    if (problem) return `Rule ${index + 1}: ${problem}`;
  }
  return null;
}

/** What is wrong with a response time, in the backend's own sentence, or null. */
export function responseTimeProblem(responseTime: string): string | null {
  if (secondsOf(responseTime) >= SHORTEST_RESPONSE_SECONDS) return null;
  return `The response time of a clock must be at least ${SHORTEST_RESPONSE_SECONDS} seconds`;
}

// ---------- a clock rule in words

const isPercentage = (rule: PriceWindow): boolean => rule.clockBasis === 'PERCENTAGE_BASED';

/** "₹500", or "2%" of a rule that moves by a percentage of the price. */
function changeInWords(rule: PriceWindow, symbol: string): string {
  return isPercentage(rule) ? `${rule.value || 0}%` : amountWith(symbol, rule.value);
}

/** One clock rule in a line: "Drops ₹500 every 10 minutes, down to a floor of ₹8,000, until the close". */
export function clockRuleSummary(
  rule: PriceWindow,
  symbol: string,
  isLast: boolean,
  move: ClockMove,
): string {
  const change = `${move.falls ? 'Drops' : 'Rises'} ${changeInWords(rule, symbol)}`;
  const tick = `every ${timeWords(tickSecondsOf(rule))}`;
  const limit = `${move.falls ? 'down' : 'up'} to a ${limitOf(move)} of ${amountWith(symbol, rule.clockStopAt)}`;
  const length = isLast ? 'until the close' : `for ${timeWords(secondsOf(rule.duration))}`;
  return `${change} ${tick}, ${limit}, ${length}`;
}

/** A clock rule on the timeline: "₹500 / 10 min", "2% / 30 s". */
export function clockRuleShort(rule: PriceWindow, symbol: string): string {
  const seconds = tickSecondsOf(rule);
  const tick = seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
  return `${changeInWords(rule, symbol)} / ${tick}`;
}

// ---------- sending

export const CLOCK_RULE = 'CLOCK_BASED_PRICE_CHANGE_POLICY';

/** The name a clock rule is sent under: its place among the rules. */
export const clockRuleNameAt = (index: number): string => `Clock rule ${index + 1}`;

/**
 * A clock rule as it is sent, at its place. It carries a name: the backend says "Clock rule 1
 * never moves the price" by it, where a rule without one is called by its kind.
 */
export function clockRuleInputOf(
  rule: PriceWindow,
  index: number,
  isLast: boolean,
): PriceRulePolicyInput {
  return {
    type: CLOCK_RULE,
    name: clockRuleNameAt(index),
    order: index + 1,
    // Only the last rule runs until the close, which the backend writes as no time at all.
    windowDuration: isLast ? 'PT0S' : rule.duration,
    basis: rule.clockBasis ?? 'AMOUNT_BASED',
    value: parseFloat(rule.value),
    // The tick: how long each price stands.
    duration: rule.clockTick ?? 'PT0S',
    thresholdPrice: parseFloat(rule.clockStopAt),
  };
}
