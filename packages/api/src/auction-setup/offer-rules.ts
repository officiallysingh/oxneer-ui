/**
 * The offer rules of an auction (setup.md, "Screen 2: Offer rules"): the protocol, which is the
 * mechanism with what participants see of each other and of the offers, and the rules that
 * mechanism takes. They are set once, together; afterwards the protocol changes with the auction
 * (`changeProtocol`) and each rule through the policy calls (`policies.ts`).
 */
import type { Api } from '../client';
import type { Schemas } from '../types';
import { written, type Written } from '../versioned';
import { updateAuction } from './basics';

/** The protocol as the auction reads it back, each choice with the platform's sentence. */
export type AuctionProtocol = Schemas['Protocol'];

/** The protocol as it is sent: always whole, a part of it alone is refused as malformed. */
export type AuctionProtocolInput =
  Schemas['OpenProtocolInput'] | Schemas['SealedProtocolInput'] | Schemas['ClockProtocolInput'];

export type AuctionMechanismName = AuctionProtocolInput['mechanism'];
export type OfferVisibilityName = AuctionProtocolInput['offerVisibility'];
export type ParticipantVisibilityName = AuctionProtocolInput['participantVisibility'];

/** One rule of the price progression: by what the next offer beats the standing price, or how a clock moves. */
export type PriceRulePolicyInput =
  | Schemas['StepBasedOfferPricePolicyInput']
  | Schemas['FixedPercentageBasedOfferPricePolicyInput']
  | Schemas['PercentageRangeBasedOfferPricePolicyInput']
  | Schemas['ClockBasedPriceChangePolicyInput'];

/** The price rules of an open or a clocked auction, run one after another by their `order`. */
export type PriceProgressionInput = Omit<Schemas['PriceProgressionPolicyInput'], 'policies'> & {
  policies: PriceRulePolicyInput[];
};

export type SealedOfferPolicyInput = Schemas['SealedOfferPolicyInput'];

/**
 * What the first save sends. An open and a clocked auction take a price progression and no
 * sealed offer policy, a sealed one the reverse; anything else is refused at
 * `offerRulesPolicyForMechanism`.
 */
export interface OfferRulesInput {
  protocol: AuctionProtocolInput;
  priceProgressionPolicy?: PriceProgressionInput;
  sealedOfferPolicy?: SealedOfferPolicyInput;
}

/**
 * Sets the offer rules of an auction that has none. `ifMatch` is the auction's version. An
 * auction that has a protocol already is refused (`offer-rules-already-set`).
 */
export async function setOfferRules(
  api: Api,
  auctionId: string,
  rules: OfferRulesInput,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/offer-rules', {
    params: { path: { id: auctionId }, header: { 'If-Match': ifMatch } },
    body: rules as Schemas['OfferRulesCreationRQ'],
  });
  return written(answer);
}

/**
 * Changes the protocol of an auction whose offer rules are set. The rules stay as they are: after
 * a change of the mechanism the setup summary says which no longer apply and which are missing.
 */
export function changeProtocol(
  api: Api,
  auctionId: string,
  protocol: AuctionProtocolInput,
  ifMatch: string,
): Promise<Written> {
  return updateAuction(api, auctionId, { protocol }, ifMatch);
}
