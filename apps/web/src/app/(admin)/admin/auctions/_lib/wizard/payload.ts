import type { AuctionWorkflowStep, PolicyItemRQ, WorkflowStepPhase } from '@oxneer/api/legacy';
import { resolveStr } from '@/components/common/admin/format';
import { POLICY_DEFAULTS, paymentStepData } from '../../_components/PolicyShared';
import type { ParticipationState, WizardState } from './types';

/** The wizard builds simple (one unit, one round) auctions only. */
export const AUCTION_TYPE = 'SIMPLE';

export function buildMinimumParticipantsPolicy(form: ParticipationState): PolicyItemRQ | null {
  if (!form.minimumEnabled) return null;
  const days = parseInt(form.checkDays, 10) || 0;
  const hours = parseInt(form.checkHours, 10) || 0;
  const minutes = parseInt(form.checkMinutes, 10) || 0;
  const totalHours = days * 24 + hours;
  const duration =
    totalHours && minutes
      ? `PT${totalHours}H${minutes}M`
      : totalHours
        ? `PT${totalHours}H`
        : minutes
          ? `PT${minutes}M`
          : 'PT0S';
  return {
    type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
    name: 'Minimum required participants',
    description: 'Minimum required participants, if not met then the Auction will be cancelled',
    order: 1,
    count: parseInt(form.minimumCount, 10) || 0,
    preStartValidationDuration: duration,
  };
}

const TIE_POLICY_TYPE: Record<string, string> = {
  EARLIEST: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
  RANDOM: 'RANDOM_TIE_BREAKING_POLICY',
  REBID: 'COMPETE_IN_ANOTHER_ROUND_TIE_BREAKING_POLICY',
};

const TIE_POLICY_TEXT: Record<string, { name: string; description: string }> = {
  EARLIEST_OFFER_TIE_BREAKING_POLICY: {
    name: 'Earliest offer tie breaking',
    description: 'If the winning offers tie, the earliest offer wins',
  },
  RANDOM_TIE_BREAKING_POLICY: {
    name: 'Random tie breaking',
    description: 'If the winning offers tie, one is picked at random',
  },
  COMPETE_IN_ANOTHER_ROUND_TIE_BREAKING_POLICY: {
    name: 'Compete in another round',
    description: 'If the winning offers tie, the tied participants bid again',
  },
};

const withOrders = (policies: PolicyItemRQ[]) =>
  policies.map((policy, index) => ({ ...policy, order: index + 1 }));

/** Setup step 4: the PARTICIPATION policies the wizard owns (minimum participants). */
export function buildPreAuctionPolicies(state: WizardState): PolicyItemRQ[] {
  const minimum = buildMinimumParticipantsPolicy(state.participation);
  return withOrders(minimum ? [minimum] : []);
}

/** Setup step 5: the CLEARING policies the wizard owns, in screen order: who
 *  wins, what they pay, and (sealed only) how ties are broken. No-sale handling
 *  and result confirmation have no backend fields yet, so they stay in wizard
 *  state. The reserve price is set at creation, not here. */
export function buildPostAuctionPolicies(state: WizardState): PolicyItemRQ[] {
  const { offer, award } = state;
  const policies: PolicyItemRQ[] = [];

  if (award.winnerType) {
    const winner = POLICY_DEFAULTS[award.winnerType];
    policies.push({
      type: award.winnerType,
      name: winner?.name,
      description: winner?.description,
      kth: parseInt(award.winnerKth, 10) || 1,
    });
  }

  if (award.winnerPriceType) {
    const winnerPrice = POLICY_DEFAULTS[award.winnerPriceType];
    policies.push({
      type: award.winnerPriceType,
      name: winnerPrice?.name,
      description: winnerPrice?.description,
      kth: parseInt(award.winnerPriceKth, 10) || 1,
    });
  }

  // Only sealed bids can tie: open and clock offers must beat the best price.
  const tieType = TIE_POLICY_TYPE[award.ties];
  if (tieType && offer.mechanism === 'SEALED') {
    policies.push({ type: tieType, ...TIE_POLICY_TEXT[tieType] });
  }

  return withOrders(policies);
}

const policyTypeOf = (policy: PolicyItemRQ) => resolveStr(policy.type);
const policyPhaseOf = (policy: PolicyItemRQ) => resolveStr(policy.phase);

/** Saved policies in the PARTICIPATION phase. */
export function isParticipationPolicy(policy: PolicyItemRQ): boolean {
  return (
    policyPhaseOf(policy) === 'PARTICIPATION' ||
    policyTypeOf(policy) === 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY'
  );
}

/** Saved policies in the CLEARING phase, apart from the reserve price (set at creation). */
export function isClearingPolicy(policy: PolicyItemRQ): boolean {
  const type = policyTypeOf(policy);
  if (type === 'RESERVE_PRICE_POLICY') return false;
  return (
    policyPhaseOf(policy) === 'CLEARING' ||
    type.includes('WINNER_DETERMINATION') ||
    type.includes('WINNER_PRICE_DETERMINATION') ||
    type.includes('TIE_BREAKING')
  );
}

/** Policies the wizard may remove when the admin switches them off. Anything
 *  else in the phase (custom organisation policies) is left alone. */
export function isWizardPhasePolicy(policy: PolicyItemRQ): boolean {
  const type = policyTypeOf(policy);
  return (
    type === 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY' ||
    type.includes('WINNER_DETERMINATION') ||
    type.includes('WINNER_PRICE_DETERMINATION') ||
    type.includes('TIE_BREAKING')
  );
}

/** The workflow phase of a saved step. Steps without one (terms, participation
 *  form) are always before the auction; a payment carries it in its policy. */
export function workflowStepPhase(step: AuctionWorkflowStep): WorkflowStepPhase {
  const phase = resolveStr(step.phase) || paymentStepData(step).phase;
  return phase === 'POST_AUCTION' ? 'POST_AUCTION' : 'PRE_AUCTION';
}
