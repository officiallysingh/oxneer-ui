'use client';

/**
 * The policies of a set award, each changed on its own through the wizard's frame: the award
 * confirmation, the winner rule's name, and the tie rule.
 */
import { addPolicy, deletePolicy, type TieBreakingPolicyType } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  awardPolicyRefusalOf,
  confirmationInputOf,
  tieBreakingInputOf,
  winnerRuleInputOf,
  type Confirmation,
  type SavedWinnerRule,
} from '../_lib/wizard/award';
import type { AuctionSetup } from './useAuctionSetup';
import { useSavedPolicyChanges, type SavedPolicyChanges } from './useSavedPolicyChanges';
import { useSetupChange, type ChangeOutcome } from './useSetupChange';

export const useConfirmationChanges = (setup: AuctionSetup): SavedPolicyChanges<Confirmation> =>
  useSavedPolicyChanges(setup, confirmationInputOf, awardPolicyRefusalOf);

/** The winner rule as it is saved, and the name to give it. */
export interface WinnerRuleRename {
  saved: SavedWinnerRule;
  name: string;
}

export const useWinnerRuleChanges = (setup: AuctionSetup): SavedPolicyChanges<WinnerRuleRename> =>
  useSavedPolicyChanges(
    setup,
    ({ saved, name }) => winnerRuleInputOf(saved, name),
    awardPolicyRefusalOf,
  );

export interface TieBreakingChanges {
  /** A change is on its way. */
  busy: boolean;
  /** Gives the auction a tie rule where it holds none. */
  add: (type: TieBreakingPolicyType) => Promise<ChangeOutcome>;
  /** Puts the other tie rule in the place of the saved one. */
  replace: (policyId: string, type: TieBreakingPolicyType) => Promise<ChangeOutcome>;
  remove: (policyId: string) => Promise<ChangeOutcome>;
}

export function useTieBreakingChanges(setup: AuctionSetup): TieBreakingChanges {
  const { auctionId } = setup;
  const { busy, attempt } = useSetupChange(setup, awardPolicyRefusalOf);
  // A policy is added and deleted without `If-Match`.
  const add = (type: TieBreakingPolicyType) => addPolicy(api, auctionId, tieBreakingInputOf(type));
  const remove = (policyId: string) => deletePolicy(api, auctionId, policyId);

  return {
    busy,
    add: (type) => attempt(() => add(type)),
    // The backend takes one tie rule and no change of its kind (`policy-update-type-mismatch`):
    // the saved one is deleted, then the other one added (BF-20-25).
    replace: (policyId, type) =>
      attempt(
        () => remove(policyId),
        async () => {
          await setup.save(() => add(type));
        },
      ),
    remove: (policyId) => attempt(() => remove(policyId)),
  };
}
