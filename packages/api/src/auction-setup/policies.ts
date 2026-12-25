/**
 * The policies of an auction, changed one at a time once its screen is saved (setup.md, "Later
 * edits: policies and workflow steps"). A policy has no version of its own: every write answers
 * the auction's new `ETag`, and a change sends the auction's as `If-Match`.
 */
import type { Api } from '../client';
import type { operations } from '../generated/schema';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/** A policy as the auction reads it back, whatever its kind. */
export type AuctionPolicy = Schemas['Policy'];

/** A policy as it is sent, whole. An `id` or an `order` in it is not read. */
export type AuctionPolicyInput =
  operations['add-policy']['requestBody']['content']['application/json'];

/** The kinds of policy, as `policyType` filters them. */
export type AuctionPolicyType = NonNullable<
  NonNullable<operations['get-policies']['parameters']['query']>['policyType']
>;

/**
 * The platform's own words for a rule or a step in this auction: `result` is one line for a
 * list, `description` the full text.
 */
export type Evaluation = Schemas['Evaluation'];

/** The reserve price: a margin on the opening price, added in a forward auction, taken off in a reverse one. */
export type ReservePricePolicy = Schemas['ReservePricePolicy'];
export type ReservePricePolicyInput = Schemas['ReservePricePolicyInput'];

/** The auction's policies, or those of one kind. None of the kind: an empty list. */
export async function listPolicies(
  api: Api,
  auctionId: string,
  type?: AuctionPolicyType,
): Promise<AuctionPolicy[]> {
  const answer = await api.GET('/api/v1/auctions/{id}/policies', {
    params: { path: { id: auctionId }, query: type ? { policyType: type } : {} },
  });
  return dataOf(answer);
}

/**
 * Adds a policy to a saved auction. Answers the policy's id and the auction's new version. A kind
 * the auction has already answers 409 `policy-already-exists`.
 */
export async function addPolicy(
  api: Api,
  auctionId: string,
  policy: AuctionPolicyInput,
): Promise<Written> {
  const answer = await api.POST('/api/v1/auctions/{id}/policies', {
    params: { path: { id: auctionId } },
    body: policy,
  });
  return written(answer);
}

/**
 * Changes one policy, sent whole. `ifMatch` is the auction's version; a newer one answers 409
 * `resource-changed`. The policy keeps its id; another `type` than it has answers 409
 * `policy-update-type-mismatch`.
 */
export async function updatePolicy(
  api: Api,
  auctionId: string,
  policyId: string,
  policy: AuctionPolicyInput,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PUT('/api/v1/auctions/{id}/policies/{policyId}', {
    params: { path: { id: auctionId, policyId }, header: { 'If-Match': ifMatch } },
    body: policy,
  });
  return written(answer);
}

/** Removes one policy. Takes no `If-Match`; answers the auction's new version. */
export async function deletePolicy(
  api: Api,
  auctionId: string,
  policyId: string,
): Promise<Written> {
  const answer = await api.DELETE('/api/v1/auctions/{id}/policies/{policyId}', {
    params: { path: { id: auctionId, policyId } },
  });
  return written(answer);
}

/** One rule of a price progression as it is sent: the place it takes is its `order`. */
type PriceRuleInput =
  operations['add-price-rule-policy']['requestBody']['content']['application/json'];

/**
 * Adds one price rule to a price progression. It goes where its `order` puts it, before the last
 * rule (1 up to the number of rules held, with a window above zero): the rules from there on move
 * one down and the last stays "until the close". Anything else answers 409
 * `price-progression-policy-malformed`. Takes no `If-Match`; answers the rule's id and the
 * auction's new version.
 */
export async function addPriceRule(
  api: Api,
  auctionId: string,
  progressionId: string,
  rule: PriceRuleInput,
): Promise<Written> {
  const answer = await api.POST(
    '/api/v1/auctions/{id}/policies/{priceProgressionPolicyId}/price-rule-policies',
    {
      params: { path: { id: auctionId, priceProgressionPolicyId: progressionId } },
      body: rule,
    },
  );
  return written(answer);
}

/**
 * Deletes one price rule. The rules after it move one up; when it was the last, the one before it
 * runs until the close. The only rule answers 409 `price-progression-policy-malformed`. Takes no
 * `If-Match`; answers the auction's new version.
 */
export async function deletePriceRule(
  api: Api,
  auctionId: string,
  progressionId: string,
  ruleId: string,
): Promise<Written> {
  const answer = await api.DELETE(
    '/api/v1/auctions/{id}/policies/{priceProgressionPolicyId}/price-rule-policies/{policyId}',
    {
      params: {
        path: { id: auctionId, priceProgressionPolicyId: progressionId, policyId: ruleId },
      },
    },
  );
  return written(answer);
}

/**
 * How the platform would describe a policy that is not saved, in this auction (setup.md, "Later
 * edits: policies and workflow steps"). The answer holds the evaluation under the policy's name,
 * or under the name of its kind when it carries none. A price progression answers one more for
 * each of its price rules, under that rule's name: two rules without a name and of one kind come
 * back as one. A price rule on its own answers 409 `price-rule-policy-evaluated-alone`. Nothing
 * is saved, no version is taken, and a published auction answers too.
 */
export async function previewPolicy(
  api: Api,
  auctionId: string,
  policy: AuctionPolicyInput,
): Promise<Record<string, Evaluation>> {
  const answer = await api.POST('/api/v1/auctions/{id}/policies/preview', {
    params: { path: { id: auctionId } },
    body: policy,
  });
  // The OpenAPI document names the answer of a write here; the backend answers the evaluations
  // by name (BF-20-26).
  return dataOf(answer) as unknown as Record<string, Evaluation>;
}
