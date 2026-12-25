'use client';

/**
 * One saved policy of the auction changed on its own, through the wizard's frame: the sealed
 * offer policy, the soft close, the minimum participants. Each is sent whole.
 */
import { addPolicy, deletePolicy, updatePolicy, type AuctionPolicyInput } from '@oxneer/api';

import { api } from '@/lib/api';

import type { AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export interface SavedPolicyChanges<Values> {
  /** A change is on its way. */
  busy: boolean;
  /** Changes the saved policy, with the auction's version. */
  change: (policyId: string, values: Values) => Promise<ChangeOutcome>;
  /** Gives the auction the policy where it holds none. */
  add: (values: Values) => Promise<ChangeOutcome>;
  /** Removes the policy. */
  remove: (policyId: string) => Promise<ChangeOutcome>;
}

/**
 * `inputOf` writes the policy as it is sent; `refusalOf` reads the refusals that are about it,
 * to be said beside it.
 */
export function useSavedPolicyChanges<Values>(
  setup: AuctionSetup,
  inputOf: (values: Values) => AuctionPolicyInput,
  refusalOf: (error: unknown) => string | null,
): SavedPolicyChanges<Values> {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, refusalOf);

  return {
    busy,
    change: (policyId, values) =>
      attempt((ifMatch) => updatePolicy(api, auctionId, policyId, inputOf(values), ifMatch)),
    // A policy is added and deleted without `If-Match`.
    add: (values) => attempt(() => addPolicy(api, auctionId, inputOf(values))),
    remove: (policyId) => attempt(() => deletePolicy(api, auctionId, policyId)),
  };
}
