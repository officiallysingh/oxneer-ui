'use client';

/**
 * The price rules of a saved open auction changed one at a time, each through the wizard's frame:
 * a change of a rule sends the auction's version, and every answer is the setup's next one.
 */
import { addPriceRule, deletePriceRule, updatePolicy, type Written } from '@oxneer/api';
import { useState } from 'react';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { ruleInputAt, ruleRefusalOf } from '../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../_lib/wizard/types';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** How a change of one rule ended. A refusal about the rule comes back in the backend's sentence. */
export type RuleChangeOutcome =
  | { saved: true }
  /** `problem` is null when the refusal was told elsewhere: by the wizard's frame, or as a toast. */
  | { saved: false; problem: string | null };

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

export function usePriceRuleChanges(setup: AuctionSetup, progressionId: string): PriceRuleChanges {
  const { auctionId } = setup;
  const [busy, setBusy] = useState(false);

  async function attempt(write: (ifMatch: string) => Promise<Written>): Promise<RuleChangeOutcome> {
    setBusy(true);
    try {
      await setup.save(write);
      return { saved: true };
    } catch (error) {
      // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
      if (isAnsweredBySetup(error)) return { saved: false, problem: null };
      const problem = ruleRefusalOf(error);
      if (problem === null) tellProblem(error);
      return { saved: false, problem };
    } finally {
      setBusy(false);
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
      attempt(() => addPriceRule(api, auctionId, progressionId, ruleInputAt(rule, order, false))),
    remove: (ruleId) => attempt(() => deletePriceRule(api, auctionId, progressionId, ruleId)),
  };
}
