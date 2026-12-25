'use client';

import {
  softClosePolicyInputOf,
  softCloseRefusalOf,
  type SoftCloseFieldValues,
} from '../_lib/wizard/schedule';
import type { AuctionSetup } from './useAuctionSetup';
import { useSavedPolicyChanges, type SavedPolicyChanges } from './useSavedPolicyChanges';

/**
 * The soft close of a saved auction changed on its own: from the first save of the schedule on
 * it is a policy, and no part of a reschedule.
 */
export const useSoftCloseChanges = (
  setup: AuctionSetup,
): SavedPolicyChanges<SoftCloseFieldValues> =>
  useSavedPolicyChanges(setup, softClosePolicyInputOf, softCloseRefusalOf);
