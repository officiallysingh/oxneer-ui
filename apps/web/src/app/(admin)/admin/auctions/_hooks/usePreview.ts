'use client';

/**
 * The platform's own description of a rule or a step while it is edited (setup.md, "Later edits:
 * policies and workflow steps"): asked for once the typing has settled, from the preview calls,
 * which save nothing. Null when there is nothing to say: no rule yet, an auction that is not
 * created, or values the backend refuses. The form says what is wrong with those.
 */
import type { AuctionPolicyInput, Evaluation, WorkflowStepInput } from '@oxneer/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';

import { useAuctionSetupIfCreated } from '../_context';
import { previewNameAt, rulesToDescribe } from '../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../_lib/wizard/types';
import { auctionSetupQueries } from './auctionSetupQueries';

/** How long the values stand still before the backend is asked about them. */
const TYPING_SETTLES_MS = 400;

/** The values as text once they have settled, or null while there is nothing to ask about. */
function useSettled(auctionId: string | null, values: object | null): string | null {
  const typed = auctionId !== null && values !== null ? JSON.stringify(values) : null;
  const settled = useDebouncedValue(typed, TYPING_SETTLES_MS);
  // What is no longer there is not asked about, also before the wait is over.
  return typed === null ? null : settled;
}

/**
 * The evaluations of a policy as it would be saved, by name: one for a policy, and one more for
 * each price rule of a price progression.
 */
export function usePolicyPreview(
  auctionId: string | null,
  policy: AuctionPolicyInput | null,
): Record<string, Evaluation> | null {
  const settled = useSettled(auctionId, policy);
  const { data } = useQuery({
    ...auctionSetupQueries.policyPreview(auctionId ?? '', settled ?? ''),
    enabled: settled !== null,
    // The description of the values before stays until that of the new ones is read.
    placeholderData: keepPreviousData,
  });
  return settled === null ? null : (data ?? null);
}

/** The evaluation of a step as it would be saved. */
export function useStepPreview(
  auctionId: string | null,
  step: WorkflowStepInput | null,
): Evaluation | null {
  const settled = useSettled(auctionId, step);
  const { data } = useQuery({
    ...auctionSetupQueries.stepPreview(auctionId ?? '', settled ?? ''),
    enabled: settled !== null,
    placeholderData: keepPreviousData,
  });
  return settled === null ? null : (data ?? null);
}

/**
 * The evaluation of each price rule of a list, in the list's order, from one preview of them
 * all: the backend describes a rule only within its price progression. Null for a rule the form
 * finds wrong, and for every rule while there is no answer.
 */
export function useRuleDescriptions(rules: readonly PriceWindow[]): (Evaluation | null)[] {
  const auctionId = useAuctionSetupIfCreated()?.auctionId ?? null;
  const evaluations = usePolicyPreview(auctionId, rulesToDescribe(rules));
  return rules.map((_rule, index) => evaluations?.[previewNameAt(index)] ?? null);
}
