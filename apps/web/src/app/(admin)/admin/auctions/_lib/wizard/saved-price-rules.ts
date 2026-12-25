/**
 * The price rules of a saved open auction, changed one at a time (setup guide, "Policies
 * (`PolicyApi`)"): a rule is changed under its own id and keeps its kind and its place, a new one
 * goes before the last, and a deleted one closes the gap. The last rule always runs until the close.
 */
import { isApiProblem, type Auction, type PriceRulePolicyInput } from '@oxneer/api';

import { clockRuleSummary, type ClockMove } from './clock';
import {
  FIRST_RULE,
  PROGRESSION,
  RULES_REFUSALS,
  priceRuleInputOf,
  priceRuleProblem,
  priceRuleSummary,
  savedPriceRulesOf,
  typeNameOf,
} from './offer-rules';
import type { PriceWindow } from './types';

export interface SavedProgression {
  /** The price progression's own id: a rule is added to it and deleted from it. */
  id: string;
  /** Its rules in the order they run, each under its own id. */
  rules: PriceWindow[];
}

/** The price progression the auction has saved, or null when it has none. */
export function savedProgressionOf(auction: Auction): SavedProgression | null {
  const progression = (auction.policies ?? []).find((policy) => typeNameOf(policy) === PROGRESSION);
  if (!progression?.id) return null;
  return { id: progression.id, rules: savedPriceRulesOf(auction) };
}

/** A saved rule in one line, whatever its kind. `move` is the way a clock rule moves the price. */
export function savedRuleSummary(
  rule: PriceWindow,
  symbol: string,
  isLast: boolean,
  move: ClockMove,
): string {
  return rule.type === 'CLOCK'
    ? clockRuleSummary(rule, symbol, isLast, move)
    : priceRuleSummary(rule, symbol, isLast);
}

/** One rule as it is sent on its own: at its place (1, 2, 3…), the last until the close. */
export function ruleInputAt(
  rule: PriceWindow,
  order: number,
  isLast: boolean,
): PriceRulePolicyInput {
  return priceRuleInputOf(rule, order - 1, isLast);
}

/** What is wrong with a rule before it is sent, under the name the screen gives it, or null. */
export function ruleProblemOf(rule: PriceWindow, label: string, isLast: boolean): string | null {
  const problem = priceRuleProblem(rule, isLast);
  return problem ? `${label}: ${problem}` : null;
}

/** What a rule added to a saved auction starts as. It goes before the last, so it has a length. */
export const NEW_SAVED_RULE: PriceWindow = { ...FIRST_RULE, id: 'new-rule', duration: 'PT30M' };

export interface RulePlace {
  /** The `order` the new rule takes; the rules from there on move one down. */
  order: number;
  label: string;
}

/** Where a new rule can go: before any rule held, never after the last. The nearest to the close first. */
export function placesForNewRule(heldRules: number): RulePlace[] {
  const places: RulePlace[] = [];
  for (let order = heldRules; order >= 1; order -= 1) {
    places.push({
      order,
      label: order === heldRules ? `Before rule ${order}, the last` : `Before rule ${order}`,
    });
  }
  return places;
}

/** A rule keeps its kind: the backend refuses a change into another one. */
const RULE_REFUSALS = [...RULES_REFUSALS, 'policy-update-type-mismatch'];

/** "must not be null" says what is wrong but not with what: the property goes in front. */
function sentenceOf(violation: { field: string | null; message: string }): string {
  const saysOnlyWhatIsWrong = /^[a-z]/.test(violation.message);
  return saysOnlyWhatIsWrong && violation.field
    ? `${violation.field} ${violation.message}`
    : violation.message;
}

/**
 * What a refused change of one rule says about the rule, in the backend's sentences, or null
 * when the refusal is about something else (the auction changed elsewhere, the network).
 */
export function ruleRefusalOf(error: unknown): string | null {
  if (!isApiProblem(error)) return null;
  if (RULE_REFUSALS.includes(error.code)) return error.detail;
  if (error.violations.length === 0) return null;
  return [...new Set(error.violations.map(sentenceOf))].join(' · ');
}
