/**
 * The price rules of a saved open auction, changed one at a time (setup guide, "Policies
 * (`PolicyApi`)"): a rule is changed under its own id and keeps its kind and its place, a new one
 * goes before the last, and a deleted one closes the gap. The last rule always runs until the close.
 */
import {
  isApiProblem,
  nameOf,
  type Auction,
  type AuctionMechanismName,
  type PriceProgressionInput,
  type PriceRulePolicyInput,
} from '@oxneer/api';

import {
  FIRST_CLOCK_RULE,
  clockRuleInputOf,
  clockRuleNameAt,
  clockRuleProblem,
  clockRuleSummary,
  type ClockMove,
} from './clock';
import {
  FIRST_RULE,
  MECHANISMS,
  PROGRESSION,
  RULES_REFUSALS,
  priceRuleInputOf,
  priceRuleProblem,
  priceRuleSummary,
  progressionNameOf,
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

/** The mechanism the auction has saved, or null while its offer rules are not set. */
export function savedMechanismOf(auction: Auction): AuctionMechanismName | null {
  if (!auction.protocol) return null;
  const mechanism: string = nameOf(auction.protocol.mechanism);
  return MECHANISMS.find((one) => one === mechanism) ?? null;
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
  return rule.type === 'CLOCK'
    ? clockRuleInputOf(rule, order - 1, isLast)
    : priceRuleInputOf(rule, order - 1, isLast);
}

/** What is wrong with a rule before it is sent, under the name the screen gives it, or null. */
export function ruleProblemOf(rule: PriceWindow, label: string, isLast: boolean): string | null {
  const problem =
    rule.type === 'CLOCK' ? clockRuleProblem(rule, isLast) : priceRuleProblem(rule, isLast);
  return problem ? `${label}: ${problem}` : null;
}

/** What a rule added to a saved auction starts as. It goes before the last, so it has a length. */
export const NEW_SAVED_RULE: PriceWindow = { ...FIRST_RULE, id: 'new-rule', duration: 'PT30M' };
export const NEW_SAVED_CLOCK_RULE: PriceWindow = {
  ...FIRST_CLOCK_RULE,
  id: 'new-rule',
  duration: 'PT30M',
};

/**
 * The first rule of an auction that holds no price rules, as it is sent: a price progression of
 * its own, the rule running until the close. An auction made open or clocked after it was sealed
 * has none.
 */
export function progressionInputOf(firstRule: PriceWindow): PriceProgressionInput {
  return {
    type: PROGRESSION,
    name: progressionNameOf(firstRule.type === 'CLOCK'),
    policies: [ruleInputAt(firstRule, 1, true)],
  };
}

export interface RuleToRename {
  ruleId: string;
  /** The rule whole, as a change of it is sent, under the name of its new place. */
  rule: PriceRulePolicyInput;
}

/**
 * The saved clock rules whose name no longer says their place, after one was added or deleted.
 * `rulesInOrder` is the list as it is now; `null` stands for a rule just added, which was sent
 * under its right name. The backend calls a clock rule by its name ("Clock rule 2 never moves
 * the price"), so a rule that moved is sent again under the name of its new place.
 */
export function clockRulesToRename(rulesInOrder: readonly (PriceWindow | null)[]): RuleToRename[] {
  const lastIndex = rulesInOrder.length - 1;
  return rulesInOrder.flatMap((rule, index) => {
    if (!rule || rule.type !== 'CLOCK' || rule.name === clockRuleNameAt(index)) return [];
    return [{ ruleId: rule.id, rule: clockRuleInputOf(rule, index, index === lastIndex) }];
  });
}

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

/**
 * A rule keeps its kind: the backend refuses a change into another one. And it takes only the
 * rules of the auction's mechanism: no rule of steps in a clocked auction.
 */
const RULE_REFUSALS = [
  ...RULES_REFUSALS,
  'policy-update-type-mismatch',
  'policy-not-for-mechanism',
  // The price rules as a whole are deleted only where the mechanism takes none.
  'required-policy-delete-not-allowed',
];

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
