'use client';

/**
 * The sealed offer policy of a saved auction changed on its own, through the wizard's frame.
 * After a change of the mechanism it is added to an auction made sealed, and deleted from one
 * that is sealed no longer.
 */
import { addPolicy, deletePolicy, updatePolicy } from '@oxneer/api';

import { api } from '@/lib/api';

import { sealedOfferInputOf, sealedRefusalOf, type SealedOfferValues } from '../_lib/wizard/sealed';
import type { AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export interface SealedOfferChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Changes the saved policy. It is sent whole, with the auction's version. */
  change: (policyId: string, values: SealedOfferValues) => Promise<ChangeOutcome>;
  /** Gives a sealed auction that holds none its policy. */
  add: (values: SealedOfferValues) => Promise<ChangeOutcome>;
  /** Deletes the policy of an auction that is sealed no longer. */
  remove: (policyId: string) => Promise<ChangeOutcome>;
}

export function useSealedOfferChanges(setup: AuctionSetup): SealedOfferChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, sealedRefusalOf);

  return {
    busy,
    change: (policyId, values) =>
      attempt((ifMatch) =>
        updatePolicy(api, auctionId, policyId, sealedOfferInputOf(values), ifMatch),
      ),
    // A policy is added and deleted without `If-Match`.
    add: (values) => attempt(() => addPolicy(api, auctionId, sealedOfferInputOf(values))),
    remove: (policyId) => attempt(() => deletePolicy(api, auctionId, policyId)),
  };
}
