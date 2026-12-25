/**
 * The sealed offer policy (setup guide, "Sealed"; brief B2): how many times a participant may
 * replace their sealed offer, and whether a replacement must be better than their own last one.
 * A sealed auction takes it in place of price rules.
 */
import { isApiProblem, nameOf, type Auction, type SealedOfferPolicyInput } from '@oxneer/api';

export const SEALED_OFFER_POLICY = 'SEALED_OFFER_POLICY';

export interface SealedOfferValues {
  /** How many times an offer may be replaced, as it is typed. 0: the first offer is final. */
  revisions: string;
  /** A replacement must beat the participant's own last offer. */
  improvingOnly: boolean;
}

/** What a new sealed auction starts with, as the setup guide's example has it. */
export const NEW_SEALED_OFFERS: SealedOfferValues = { revisions: '1', improvingOnly: true };

/** A whole number the backend can read: it answers a longer one with "Malformed request body". */
const WHOLE_NUMBER = /^\d{1,9}$/;

/** What is wrong with the number of replacements as it is typed, or null. */
export function revisionsProblem(revisions: string): string | null {
  return WHOLE_NUMBER.test(revisions.trim())
    ? null
    : 'Give how many times an offer may be replaced: a whole number, 0 or more.';
}

/** With no replacement there is nothing a later offer could improve on. */
export function canReplace(values: SealedOfferValues): boolean {
  return revisionsProblem(values.revisions) === null && Number(values.revisions) > 0;
}

/** The policy as it is sent: by the first save, and whole on every later change. */
export function sealedOfferInputOf(values: SealedOfferValues): SealedOfferPolicyInput {
  return {
    type: SEALED_OFFER_POLICY,
    revisions: Number(values.revisions),
    improvingOnly: values.improvingOnly,
  };
}

/** The sealed offer policy an auction has saved, under the id it is changed with. */
export interface SavedSealedOffers extends SealedOfferValues {
  id: string;
}

interface HeldSealedOfferPolicy {
  id?: string | null;
  type?: Record<string, string> | null;
  revisions?: number | null;
  improvingOnly?: boolean | null;
}

export function savedSealedOffersOf(auction: Auction): SavedSealedOffers | null {
  const policies = (auction.policies ?? []) as HeldSealedOfferPolicy[];
  const held = policies.find(
    (policy) => policy.type && nameOf(policy.type) === SEALED_OFFER_POLICY,
  );
  if (!held?.id) return null;
  return {
    id: held.id,
    revisions: String(held.revisions ?? 0),
    improvingOnly: held.improvingOnly ?? false,
  };
}

/** "higher" where the auction sells, "lower" where it buys. */
export const betterOfferOf = (direction: 'FORWARD' | 'REVERSE'): 'higher' | 'lower' =>
  direction === 'REVERSE' ? 'lower' : 'higher';

/** The policy in a line: "One sealed offer each; it may be replaced once, by a higher offer". */
export function sealedOffersSummary(
  values: SealedOfferValues,
  direction: 'FORWARD' | 'REVERSE',
): string {
  const start = 'One sealed offer each';
  if (revisionsProblem(values.revisions)) return start;
  const times = Number(values.revisions);
  if (times === 0) return `${start}; it is final`;
  const better = `by a ${betterOfferOf(direction)} offer`;
  if (times === 1) {
    return `${start}; it may be replaced once${values.improvingOnly ? `, ${better}` : ''}`;
  }
  return `${start}; it may be replaced ${times} times${values.improvingOnly ? `, each time ${better}` : ''}`;
}

// ---------- refusals of a change

const LABEL_OF_PROPERTY: Record<string, string> = {
  revisions: 'Replacements allowed',
  improvingOnly: 'Improving only',
};

/** The refusals about the policy as a whole, each in the backend's sentence. */
const SEALED_REFUSALS = [
  'policy-not-for-mechanism',
  'required-policy-delete-not-allowed',
  'policy-already-exists',
];

/** What a refused change of the saved policy says, or null when it is not about the policy. */
export function sealedRefusalOf(error: unknown): string | null {
  if (!isApiProblem(error)) return null;
  if (SEALED_REFUSALS.includes(error.code)) return error.detail;
  const said = error.violations.flatMap((violation) => {
    const label = LABEL_OF_PROPERTY[violation.field ?? ''];
    return label ? [`${label}: ${violation.message}`] : [];
  });
  return said.length > 0 ? said.join(' · ') : null;
}
