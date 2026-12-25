/** A clocked auction in both formats, set, read, changed and published: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { changeProtocol, setOfferRules, type OfferRulesInput } from '../offer-rules';
import { addPolicy } from '../policies';
import { publishAuction } from '../status';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const AUCTION = `/api/v1/auctions/${ID}`;

const SEEN = { participantVisibility: 'HIDDEN', offerVisibility: 'RANK' } as const;
const FIRST_ACCEPTANCE = {
  mechanism: 'CLOCKED',
  format: 'FIRST_ACCEPTANCE',
  onThreshold: 'HOLD',
  ...SEEN,
} as const;
const LAST_REMAINING = {
  mechanism: 'CLOCKED',
  format: 'LAST_REMAINING',
  responseTime: 'PT1M',
  ...SEEN,
} as const;

const CLOCK_RULES: OfferRulesInput = {
  protocol: FIRST_ACCEPTANCE,
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Clock',
    policies: [
      {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 1',
        order: 1,
        windowDuration: 'PT30M',
        basis: 'AMOUNT_BASED',
        value: 500,
        duration: 'PT10M',
        thresholdPrice: 8000,
      },
      {
        type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
        name: 'Clock rule 2',
        order: 2,
        windowDuration: 'PT0S',
        basis: 'PERCENTAGE_BASED',
        value: 2,
        duration: 'PT5M',
        thresholdPrice: 6000,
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

describe('the first save of a clock', () => {
  test('sends the format with its setting and the clock rules, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('offer-rules-201-clock.json');

    const saved = await setOfferRules(api, ID, CLOCK_RULES, '"1"');

    expect(backend.onlyCall.path).toBe(`${AUCTION}/offer-rules`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"1"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(CLOCK_RULES);
    expect(saved).toEqual({ id: ID, etag: '"2"' });
  });

  test.each([
    [
      'a first acceptance clock without what happens at the threshold',
      'offer-rules-400-clock-threshold-action.json',
      'protocol.thresholdActionOfFirstAcceptance',
      'onThreshold is required for a first acceptance clock and not allowed for a last remaining one',
    ],
    [
      'a response time under fifteen seconds',
      'offer-rules-400-clock-response-time.json',
      'protocol.responseTimeAtLeastFifteenSeconds',
      'The response time of a clock must be at least 15 seconds',
    ],
    [
      'a tick under five seconds',
      'offer-rules-400-clock-tick.json',
      'priceProgressionPolicy.policies[].tickAtLeastFiveSeconds',
      'The price of a clock must stand for at least 5 seconds between two ticks',
    ],
  ])(
    '%s is refused at its property, in the backend’s sentence',
    async (_what, answer, field, message) => {
      const { api } = setupClientAnswering(answer);

      const refusal = await refusalOf(setOfferRules(api, ID, CLOCK_RULES, '"1"'));

      expect(refusal.status).toBe(400);
      expect(refusal.violations).toEqual([{ field, message }]);
    },
  );
});

describe('a saved clock', () => {
  test('of the first acceptance format reads its threshold setting and its rules in their order', async () => {
    const { api } = setupClientAnswering('auction-clock-first-acceptance-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.protocol).toEqual(
      expect.objectContaining({
        mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
        format: {
          FIRST_ACCEPTANCE:
            "The price moves in the participants' favour; the first to accept it wins",
        },
        onThreshold: { HOLD: 'The price holds at the threshold until the scheduled end' },
      }),
    );
    const progression = (auction.policies ?? []).find(
      (policy) => 'PRICE_PROGRESSION_POLICY' in (policy.type ?? {}),
    );
    expect(progression).toEqual(
      expect.objectContaining({
        policies: [
          expect.objectContaining({
            name: 'Clock rule 1',
            order: 1,
            windowDuration: 'PT30M',
            basis: 'AMOUNT_BASED',
            value: 500,
            duration: 'PT10M',
            thresholdPrice: 8000,
          }),
          expect.objectContaining({
            name: 'Clock rule 2',
            order: 2,
            windowDuration: 'PT0S',
            basis: 'PERCENTAGE_BASED',
            value: 2,
            duration: 'PT5M',
            thresholdPrice: 6000,
          }),
        ],
      }),
    );
  });

  test('of the last remaining format reads its response time, and no threshold setting', async () => {
    const { api } = setupClientAnswering('auction-clock-last-remaining-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(auction.protocol).toEqual(
      expect.objectContaining({
        format: {
          LAST_REMAINING: 'The price moves against the participants; the last one still in wins',
        },
        responseTime: 'PT1M',
      }),
    );
    expect(auction.protocol).not.toHaveProperty('onThreshold');
  });

  test('changes its format inside the protocol, sent whole', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-200-clock-protocol.json');

    const changed = await changeProtocol(api, ID, LAST_REMAINING, '"3"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"3"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ protocol: LAST_REMAINING });
    expect(changed.etag).toBe('"4"');
  });
});

describe('publishing a clock', () => {
  test('of the first acceptance format carries until when people can enter', async () => {
    const { api, backend } = setupClientAnswering('publish-200-clock-first-acceptance.json');

    const done = await publishAuction(api, ID, { type: 'AT_START' });

    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ entryClose: { type: 'AT_START' } });
    expect(done.etag).toBe('"4"');
  });

  test('of the last remaining format sends no body: nobody enters once it has started', async () => {
    const { api, backend } = setupClientAnswering('publish-200-clock-last-remaining.json');

    const done = await publishAuction(api, ID);

    expect(backend.onlyCall.body).toBe('');
    expect(done.etag).toBe('"5"');
  });

  test('of the last remaining format with an entry close is refused', async () => {
    const { api } = setupClientAnswering('publish-409-entry-close-not-for-mechanism.json');

    const refusal = await refusalOf(publishAuction(api, ID, { type: 'AT_START' }));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe('entry-close-not-for-mechanism');
    expect(refusal.detail).toBe(
      'Until when people can enter is not chosen for this Auction: its mechanism takes nobody in once it has started',
    );
  });
});

test('a reserve price on a first acceptance clock is refused with the reason', async () => {
  const { api } = setupClientAnswering('policy-post-409-reserve-not-with-first-acceptance.json');

  const refusal = await refusalOf(
    addPolicy(api, ID, {
      type: 'RESERVE_PRICE_POLICY',
      name: 'Reserve price',
      basis: 'AMOUNT_BASED',
      value: 9000,
      visibility: 'HIDDEN',
    }),
  );

  expect(refusal.status).toBe(409);
  expect(refusal.code).toBe('reserve-price-not-with-first-acceptance');
  expect(refusal.detail).toBe(
    "A reserve price can't be set where the first to accept the clock's price wins: the clock moves the price away from a reserve price, and its floor or ceiling limits the price instead",
  );
});
