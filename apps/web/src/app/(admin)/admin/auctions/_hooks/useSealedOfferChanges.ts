'use client';

import { sealedOfferInputOf, sealedRefusalOf, type SealedOfferValues } from '../_lib/wizard/sealed';
import type { AuctionSetup } from './useAuctionSetup';
import { useSavedPolicyChanges, type SavedPolicyChanges } from './useSavedPolicyChanges';

/**
 * The sealed offer policy of a saved auction changed on its own. After a change of the mechanism
 * it is added to an auction made sealed, and deleted from one that is sealed no longer.
 */
export const useSealedOfferChanges = (setup: AuctionSetup): SavedPolicyChanges<SealedOfferValues> =>
  useSavedPolicyChanges(setup, sealedOfferInputOf, sealedRefusalOf);
