'use client';

/** The sealed offer policy of a saved auction changed on its own, through the wizard's frame. */
import { updatePolicy } from '@oxneer/api';

import { api } from '@/lib/api';

import { sealedOfferInputOf, sealedRefusalOf, type SealedOfferValues } from '../_lib/wizard/sealed';
import type { AuctionSetup } from './useAuctionSetup';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export interface SealedOfferChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Changes the saved policy. It is sent whole, with the auction's version. */
  change: (policyId: string, values: SealedOfferValues) => Promise<ChangeOutcome>;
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
  };
}
