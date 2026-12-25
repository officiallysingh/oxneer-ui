/** A sealed auction set, read, changed and published: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { setOfferRules, type OfferRulesInput } from '../offer-rules';
import { addPolicy, deletePolicy, updatePolicy, type AuctionPolicyInput } from '../policies';
import { publishAuction } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const AUCTION = `/api/v1/auctions/${ID}`;

const SEALED = {
  mechanism: 'SEALED',
  participantVisibility: 'HIDDEN',
  offerVisibility: 'RANK',
} as const;
const POLICY = { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true } as const;
const SEALED_RULES: OfferRulesInput = { protocol: SEALED, sealedOfferPolicy: POLICY };

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the first save of a sealed auction', () => {
  test('sends the protocol with the sealed offer policy and no price rules, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('offer-rules-201-sealed.json');

    const saved = await setOfferRules(api, ID, SEALED_RULES, '"1"');

    expect(backend.onlyCall.path).toBe(`${AUCTION}/offer-rules`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"1"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(SEALED_RULES);
    expect(saved).toEqual({ id: ID, etag: '"2"' });
  });

  test('without its policy is refused: a sealed auction takes a sealed offer policy and nothing else', async () => {
    const { api } = setupClientAnswering('offer-rules-400-sealed-without-policy.json');

    const refusal = await refusalOf(setOfferRules(api, ID, { protocol: SEALED }, '"1"'));

    expect(refusal.status).toBe(400);
    expect(refusal.violations.map((violation) => violation.field)).toEqual([
      'offerRulesPolicyForMechanism',
    ]);
    expect(refusal.violations[0]!.message).toMatch(/for a sealed auction a sealed offer policy$/);
  });

  test('fewer replacements than none are refused at the policy’s property', async () => {
    const { api } = setupClientAnswering('offer-rules-400-sealed-revisions.json');

    const refusal = await refusalOf(setOfferRules(api, ID, SEALED_RULES, '"1"'));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      { field: 'sealedOfferPolicy.revisions', message: 'must be greater than or equal to 0' },
    ]);
  });
});

describe('a saved sealed auction', () => {
  test('reads its protocol and its sealed offer policy, and holds no price rules', async () => {
    const { api } = setupClientAnswering('auction-sealed-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.protocol).toEqual(
      expect.objectContaining({
        mechanism: { SEALED: 'Hidden offers by a deadline, opened together at auction end' },
      }),
    );
    const typesHeld = (auction.policies ?? []).map((policy) => Object.keys(policy.type ?? {})[0]);
    expect(typesHeld).toContain('SEALED_OFFER_POLICY');
    expect(typesHeld).not.toContain('PRICE_PROGRESSION_POLICY');
    expect(
      (auction.policies ?? []).find((policy) => 'SEALED_OFFER_POLICY' in (policy.type ?? {})),
    ).toEqual(expect.objectContaining({ id: ID, revisions: 1, improvingOnly: true }));
  });

  test('its sealed offer policy is changed under its own id with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('policy-put-200-sealed.json');
    const changed = { ...POLICY, revisions: 2, improvingOnly: false };

    const saved = await updatePolicy(api, ID, ID, changed, '"2"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(`${AUCTION}/policies/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(changed);
    expect(saved.etag).toBe('"3"');
  });

  test('its sealed offer policy is not deleted while the auction is sealed, in the backend’s sentence', async () => {
    const { api } = setupClientAnswering('policy-delete-409-required.json');

    const refusal = await refusalOf(deletePolicy(api, ID, ID));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('required-policy-delete-not-allowed');
    expect(refusal.detail).toBe(
      'Sealed Offer Policy is required in Offer rules: update it instead of deleting it',
    );
  });

  test('is published once a tie is broken and the entry close is said', async () => {
    const { api, backend } = setupClientAnswering('publish-200-sealed.json');

    const published = await publishAuction(api, ID, { type: 'AT_START' });

    expect(backend.onlyCall.path).toBe(`${AUCTION}/publish`);
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ entryClose: { type: 'AT_START' } });
    expect(published.etag).toBe('"6"');
  });
});

describe('a sealed auction made open', () => {
  test('takes its price rules as one policy, added whole', async () => {
    const { api, backend } = setupClientAnswering('policy-post-201-price-progression.json');
    const progression: AuctionPolicyInput = {
      type: 'PRICE_PROGRESSION_POLICY',
      name: 'Price progression policy',
      policies: [
        {
          type: 'STEP_BASED_OFFER_PRICE_POLICY',
          order: 1,
          windowDuration: 'PT0S',
          steps: [1, 2],
          value: 100,
        },
      ],
    };

    const added = await addPolicy(api, ID, progression);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`${AUCTION}/policies`);
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(progression);
    expect(added).toEqual({ id: ID, etag: '"5"' });
  });
});
