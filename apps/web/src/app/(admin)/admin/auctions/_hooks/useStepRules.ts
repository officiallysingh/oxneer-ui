'use client';

import { useAuctionSetup } from '../_context';
import { directionOfAuction } from '../_lib/wizard/clock';
import type { StepPhase, StepRules } from '../_lib/wizard/workflow-steps';

/** Before a currency is saved the auction is priced in the platform's own. */
const DEFAULT_CURRENCY = 'INR';

/**
 * What the rules of a step depend on: the phase it is asked in, and of the auction it belongs
 * to which way it runs and its currency.
 */
export function useStepRules(phase: StepPhase): StepRules {
  const { auction } = useAuctionSetup();
  return {
    phase,
    direction: directionOfAuction(auction),
    currency: auction.settings?.currency ?? DEFAULT_CURRENCY,
  };
}
