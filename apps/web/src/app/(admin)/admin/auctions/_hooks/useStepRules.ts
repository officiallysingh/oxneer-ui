'use client';

import { useAuctionSetup } from '../_context';
import { directionOfAuction } from '../_lib/wizard/clock';
import type { StepRules } from '../_lib/wizard/workflow-steps';

/** Before a currency is saved the auction is priced in the platform's own. */
const DEFAULT_CURRENCY = 'INR';

/** What the rules of a step take from the auction it belongs to: which way it runs, and its currency. */
export function useStepRules(): StepRules {
  const { auction } = useAuctionSetup();
  return {
    direction: directionOfAuction(auction),
    currency: auction.settings?.currency ?? DEFAULT_CURRENCY,
  };
}
