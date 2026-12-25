'use client';

/**
 * The soft close of a saved auction changed on its own, through the wizard's frame: from the
 * first save of the schedule on it is a policy, and no part of a reschedule.
 */
import { addPolicy, deletePolicy, updatePolicy } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  softClosePolicyInputOf,
  softCloseRefusalOf,
  type SoftCloseFieldValues,
} from '../_lib/wizard/schedule';
import type { AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export interface SoftCloseChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Changes the saved soft close. It is sent whole, with the auction's version. */
  change: (policyId: string, values: SoftCloseFieldValues) => Promise<ChangeOutcome>;
  /** Gives an open auction that has none its soft close. */
  add: (values: SoftCloseFieldValues) => Promise<ChangeOutcome>;
  /** Removes the soft close. */
  remove: (policyId: string) => Promise<ChangeOutcome>;
}

export function useSoftCloseChanges(setup: AuctionSetup): SoftCloseChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, softCloseRefusalOf);

  return {
    busy,
    change: (policyId, values) =>
      attempt((ifMatch) =>
        updatePolicy(api, auctionId, policyId, softClosePolicyInputOf(values), ifMatch),
      ),
    // A policy is added and deleted without `If-Match`.
    add: (values) => attempt(() => addPolicy(api, auctionId, softClosePolicyInputOf(values))),
    remove: (policyId) => attempt(() => deletePolicy(api, auctionId, policyId)),
  };
}
