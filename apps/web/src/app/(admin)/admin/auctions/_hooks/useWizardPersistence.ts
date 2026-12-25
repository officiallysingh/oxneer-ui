'use client';

import { useRef } from 'react';
import {
  auctionsApi,
  type AddWorkflowStepRQ,
  type PolicyItemRQ,
  type WorkflowStepPhase,
} from '@oxneer/api/legacy';
import { createAuction } from '@oxneer/api';
import { api } from '@/lib/api';
import { auctionCreationOf } from '../_lib/wizard/basics';
import {
  buildPostAuctionPolicies,
  buildPreAuctionPolicies,
  isClearingPolicy,
  isParticipationPolicy,
  isWizardPhasePolicy,
  workflowStepPhase,
} from '../_lib/wizard/payload';
import { resolveStr } from '@/components/common/admin/format';
import type { WizardState } from '../_lib/wizard/types';
import {
  EMPTY_PENDING_STEPS,
  pendingRequests,
  type PendingStep,
  type PendingSteps,
} from '../_lib/wizard/pendingSteps';

/** The API saves Award whole: who wins, what they pay and the winner's payment. */
export const AWARD_NEEDS_PAYMENT =
  'Add a payment step for the winner. Award is saved together with it.';

export interface PersistenceOptions {
  /** Null until the create flow saves Basics for the first time. */
  initialAuctionId: string | null;
  onCreated?: (id: string) => void;
  /** Changes the saved auction's texts, settings and unit with the wizard's version. */
  updateBasics?: (basics: WizardState['basics']) => Promise<void>;
}

/** Every API write the wizard makes. Create and edit share it: the only
 *  difference is whether the auction exists yet, and which policies it already has. */
export function useWizardPersistence({
  initialAuctionId,
  onCreated,
  updateBasics,
}: PersistenceOptions) {
  const auctionIdRef = useRef(initialAuctionId);

  const requireId = () => {
    if (!auctionIdRef.current) throw new Error('Save Basics and unit first.');
    return auctionIdRef.current;
  };

  /** Creates the draft on first save and updates it afterwards. */
  const persistBasics = async (state: WizardState): Promise<string> => {
    const { basics } = state;
    if (auctionIdRef.current) {
      if (!updateBasics) throw new Error('The auction is not read yet.');
      // Visibilities and the mechanism belong to Offer rules, saved by persistOfferRules.
      await updateBasics(basics);
      return auctionIdRef.current;
    }

    // Step 1 creates the auction with its settings, auctioneers, tags, unit and optional reserve price in one call.
    const creation = auctionCreationOf(basics);
    if (!creation) throw new Error('Add a listing and an opening price first.');

    const { id } = await createAuction(api, creation);
    if (!id) throw new Error('The auction was created, but the answer did not name it.');
    auctionIdRef.current = id;
    onCreated?.(id);
    return id;
  };

  /** Saves one phase (Participation or Award): its wizard-owned policies and
   *  its draft workflow steps. While nothing is saved in the phase yet, both go
   *  in one setup call, as the API intends (it accepts that call once). After
   *  that, policies are updated, added or removed one by one, and new steps are
   *  saved by the step editor as they're made. Returns true once the phase is
   *  saved, so the caller can stop keeping its steps as drafts. */
  const persistPhase = async (
    desired: PolicyItemRQ[],
    drafts: PendingStep[],
    phase: {
      isPhasePolicy: (policy: PolicyItemRQ) => boolean;
      stepPhase: WorkflowStepPhase;
      setup: (policies: PolicyItemRQ[], steps: AddWorkflowStepRQ[]) => Promise<void>;
    },
  ): Promise<boolean> => {
    const id = requireId();
    const [policies, workflow] = await Promise.all([
      auctionsApi.getAuctionPolicies(id),
      auctionsApi.getAuctionWorkflow(id),
    ]);
    const saved = policies.filter(phase.isPhasePolicy);
    const savedSteps = workflow.filter((step) => workflowStepPhase(step) === phase.stepPhase);

    if (!saved.length && !savedSteps.length) {
      if (!desired.length && !drafts.length) return false;
      await phase.setup(desired, pendingRequests(drafts));
      return true;
    }

    const savedOfType = (type?: string) =>
      saved.find((policy) => resolveStr(policy.type) === type && policy.id);
    const wanted = new Set(desired.map((policy) => policy.type));
    for (const policy of saved) {
      if (policy.id && isWizardPhasePolicy(policy) && !wanted.has(resolveStr(policy.type))) {
        await auctionsApi.deleteAuctionPolicy(id, policy.id);
      }
    }
    for (const policy of desired) {
      const existing = savedOfType(policy.type);
      if (existing?.id) {
        // An update never moves a policy, so it keeps its saved order.
        await auctionsApi.updateAuctionPolicy(id, existing.id, {
          ...policy,
          order: existing.order,
        });
      } else {
        // Without an order it goes last in its phase.
        await auctionsApi.addAuctionPolicy(id, { ...policy, order: undefined });
      }
    }
    // Only when the phase was saved elsewhere meanwhile: drafts go after its steps.
    for (const request of pendingRequests(drafts)) {
      await auctionsApi.addWorkflowStep(id, {
        ...request,
        order: savedSteps.length + (request.order ?? 1),
      });
    }
    return true;
  };

  /** Setup step 4, `POST /{id}/pre-auction-rules`: minimum participants and the
   *  steps participants complete to join. */
  const persistPreAuctionRules = (state: WizardState, drafts: PendingStep[] = []) =>
    persistPhase(buildPreAuctionPolicies(state), drafts, {
      isPhasePolicy: isParticipationPolicy,
      stepPhase: 'PRE_AUCTION',
      setup: (policies, steps) =>
        auctionsApi.setPreAuctionRules(requireId(), {
          ...(policies.length ? { policies } : {}),
          ...(steps.length ? { steps } : {}),
        }),
    });

  /** Setup step 5, `POST /{id}/post-auction-rules`: who wins, what they pay and
   *  the winner's steps. The API takes the award whole, so the first save needs
   *  a payment step for the winner. */
  const persistPostAuctionRules = (state: WizardState, drafts: PendingStep[] = []) =>
    persistPhase(buildPostAuctionPolicies(state), drafts, {
      isPhasePolicy: isClearingPolicy,
      stepPhase: 'POST_AUCTION',
      setup: async (policies, steps) => {
        if (!steps.some((step) => step.type === 'PAYMENT_STEP')) {
          throw new Error(AWARD_NEEDS_PAYMENT);
        }
        await auctionsApi.setPostAuctionRules(requireId(), { policies, steps });
      },
    });

  /** Saves the setup steps the old wizard still writes (Offer rules and Schedule save
   *  themselves). Returns which of Participation and Award are now
   *  saved, so the caller can drop their draft steps. */
  const persistAll = async (
    state: WizardState,
    drafts: PendingSteps = EMPTY_PENDING_STEPS,
  ): Promise<{ pre: boolean; post: boolean }> => {
    await persistBasics(state);
    const pre = await persistPreAuctionRules(state, drafts.PRE_AUCTION);
    const post = await persistPostAuctionRules(state, drafts.POST_AUCTION);
    return { pre, post };
  };

  const publish = async (state: WizardState, drafts?: PendingSteps) => {
    const saved = await persistAll(state, drafts);
    await auctionsApi.publishAuction(requireId());
    return saved;
  };

  return {
    persistBasics,
    persistPreAuctionRules,
    persistPostAuctionRules,
    persistAll,
    publish,
  };
}
