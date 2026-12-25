'use client';

/**
 * The price rules of a saved open auction changed one at a time, each through the wizard's frame:
 * a change of a rule sends the auction's version, and every answer is the setup's next one.
 */
import { addPolicy, addPriceRule, deletePolicy, deletePriceRule, updatePolicy } from '@oxneer/api';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  clockRulesToRename,
  progressionInputOf,
  ruleInputAt,
  ruleRefusalOf,
} from '../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../_lib/wizard/types';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

/** How a change of one rule ended. A refusal about the rule comes back in the backend's sentence. */
export type RuleChangeOutcome = ChangeOutcome;

export interface PriceRuleChanges {
  /** A change is on its way: the list waits. */
  busy: boolean;
  /** Changes a saved rule. It keeps its kind and its place. */
  change: (
    ruleId: string,
    rule: PriceWindow,
    order: number,
    isLast: boolean,
  ) => Promise<RuleChangeOutcome>;
  /** Adds a rule at a place before the last; the rules from there on move one down. */
  add: (rule: PriceWindow, order: number) => Promise<RuleChangeOutcome>;
  /** Deletes a rule; when it was the last, the one before it runs until the close. */
  remove: (ruleId: string) => Promise<RuleChangeOutcome>;
}

/**
 * `rules` are the saved rules in their order: an add and a delete move the rules behind them,
 * and a clock rule that moved is sent again under the name of its new place.
 */
export function usePriceRuleChanges(
  setup: AuctionSetup,
  progressionId: string,
  rules: readonly PriceWindow[],
): PriceRuleChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, ruleRefusalOf);

  /** The rule is added or deleted by now: a rename that fails is told, and takes nothing back. */
  async function rename(rulesInOrder: readonly (PriceWindow | null)[]): Promise<void> {
    try {
      for (const { ruleId, rule } of clockRulesToRename(rulesInOrder)) {
        await setup.save((ifMatch) => updatePolicy(api, auctionId, ruleId, rule, ifMatch));
      }
    } catch (error) {
      if (!isAnsweredBySetup(error)) tellProblem(error);
    }
  }

  return {
    busy,
    change: (ruleId, rule, order, isLast) =>
      attempt((ifMatch) =>
        updatePolicy(api, auctionId, ruleId, ruleInputAt(rule, order, isLast), ifMatch),
      ),
    // Adding and deleting take no `If-Match` (BF-20-13).
    add: (rule, order) =>
      attempt(
        () => addPriceRule(api, auctionId, progressionId, ruleInputAt(rule, order, false)),
        () => rename([...rules.slice(0, order - 1), null, ...rules.slice(order - 1)]),
      ),
    remove: (ruleId) =>
      attempt(
        () => deletePriceRule(api, auctionId, progressionId, ruleId),
        () => rename(rules.filter((rule) => rule.id !== ruleId)),
      ),
  };
}

export interface PriceProgressionChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Gives an auction that holds no price rules its first one, which runs until the close. */
  start: (firstRule: PriceWindow) => Promise<RuleChangeOutcome>;
  /** Deletes the price rules together: of an auction whose mechanism takes none. */
  removeAll: (progressionId: string) => Promise<RuleChangeOutcome>;
}

/**
 * The price rules as a whole, added and deleted after a change of the mechanism: an auction made
 * open or clocked holds none, and one made sealed holds rules that no longer apply.
 */
export function usePriceProgressionChanges(setup: AuctionSetup): PriceProgressionChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, ruleRefusalOf);

  // A policy is added and deleted without `If-Match`, as a price rule is (BF-20-13).
  return {
    busy,
    start: (firstRule) => attempt(() => addPolicy(api, auctionId, progressionInputOf(firstRule))),
    removeAll: (progressionId) => attempt(() => deletePolicy(api, auctionId, progressionId)),
  };
}
