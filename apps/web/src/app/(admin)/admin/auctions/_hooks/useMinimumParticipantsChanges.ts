'use client';

import {
  minimumPolicyInputOf,
  minimumRefusalOf,
  type MinimumFieldValues,
} from '../_lib/wizard/participation';
import type { AuctionSetup } from './useAuctionSetup';
import { useSavedPolicyChanges, type SavedPolicyChanges } from './useSavedPolicyChanges';

/** The minimum participants of a set phase, changed on their own: they are a policy of the auction. */
export const useMinimumParticipantsChanges = (
  setup: AuctionSetup,
): SavedPolicyChanges<MinimumFieldValues> =>
  useSavedPolicyChanges(setup, minimumPolicyInputOf, minimumRefusalOf);
