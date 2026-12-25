/** The offer rules' first save and the protocol's change, against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { changeProtocol, setOfferRules, type OfferRulesInput } from '../offer-rules';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const AUCTION = `/api/v1/auctions/${ID}`;
const IDENTITY_ONLY_WITH_FULL =
  'participantVisibility can be PUBLIC or ALIAS only with offerVisibility FULL, the only one that shows other participants: with any other offerVisibility send HIDDEN';

const OPEN_RULES: OfferRulesInput = {
  protocol: { mechanism: 'OPEN', participantVisibility: 'HIDDEN', offerVisibility: 'PRICE' },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        name: 'Steps for the first 30 minutes',
        order: 1,
        windowDuration: 'PT30M',
        steps: [1, 2, 5],
        value: 1000,
      },
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        name: '2% until the close',
        order: 2,
        windowDuration: 'PT0S',
        value: 2,
      },
    ],
  },
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the first save of the offer rules', () => {
  test('sends the protocol with its rules and the auction’s version, and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('offer-rules-201.json');

    const saved = await setOfferRules(api, ID, OPEN_RULES, '"1"');

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`${AUCTION}/offer-rules`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"1"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(OPEN_RULES);
    expect(saved).toEqual({ id: ID, etag: '"2"' });
  });

  test('who is shown without full offers is refused at the protocol, in the backend’s sentence', async () => {
    const { api } = setupClientAnswering('offer-rules-400-identity-only-with-full.json');

    const refusal = await refusalOf(setOfferRules(api, ID, OPEN_RULES, '"1"'));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      { field: 'protocol.identityShownOnlyWithFullOffers', message: IDENTITY_ONLY_WITH_FULL },
    ]);
  });

  test('rules the mechanism does not take are refused as a whole', async () => {
    const { api } = setupClientAnswering('offer-rules-400-policy-for-mechanism.json');

    const refusal = await refusalOf(setOfferRules(api, ID, OPEN_RULES, '"1"'));

    expect(refusal.violations.map((violation) => violation.field)).toEqual([
      'offerRulesPolicyForMechanism',
    ]);
    expect(refusal.violations[0]?.message).toMatch(
      /^Send the offer rules the chosen mechanism takes/,
    );
  });

  test('a second first save is refused: the rules are changed from then on', async () => {
    const { api } = setupClientAnswering('offer-rules-409-already-set.json');

    const refusal = await refusalOf(setOfferRules(api, ID, OPEN_RULES, '"2"'));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('offer-rules-already-set');
    expect(refusal.detail).toBe('Auction already has offer rules, update them instead');
  });
});

describe('the saved offer rules', () => {
  test('are read with the auction: the protocol in the platform’s words, the price rules in their order', async () => {
    const { api } = setupClientAnswering('auction-offer-rules-open-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.protocol).toEqual({
      mechanism: { OPEN: 'Open offers, each beating the standing price' },
      participantVisibility: { HIDDEN: 'Nothing of who the others are' },
      offerVisibility: { PRICE: 'Nothing of other offers; afterwards the winning price' },
    });
    const progression = (auction.policies ?? []).find(
      (policy) => 'PRICE_PROGRESSION_POLICY' in (policy.type ?? {}),
    );
    expect(progression).toEqual(
      expect.objectContaining({
        policies: [
          expect.objectContaining({
            order: 1,
            windowDuration: 'PT30M',
            steps: [1, 2, 5],
            value: 1000,
          }),
          expect.objectContaining({ order: 2, windowDuration: 'PT0S', value: 2, jumpGuard: null }),
        ],
      }),
    );
  });
});

describe('a later change of the protocol', () => {
  const PROTOCOL = {
    mechanism: 'OPEN',
    participantVisibility: 'ALIAS',
    offerVisibility: 'FULL',
  } as const;

  test('sends the protocol whole inside the auction’s change, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-200-protocol.json');

    const saved = await changeProtocol(api, ID, PROTOCOL, '"2"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(AUCTION);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ protocol: PROTOCOL });
    expect(saved.etag).toBe('"3"');
  });

  test('a refused pair is refused here as with the first save', async () => {
    const { api } = setupClientAnswering('auction-patch-400-identity-only-with-full.json');

    const refusal = await refusalOf(changeProtocol(api, ID, PROTOCOL, '"3"'));

    expect(refusal.violations).toEqual([
      { field: 'protocol.identityShownOnlyWithFullOffers', message: IDENTITY_ONLY_WITH_FULL },
    ]);
  });
});
