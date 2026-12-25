/**
 * One price rule of a saved auction changed, added and deleted, against the answers recorded
 * from the backend (setup.md, "Policies (`PolicyApi`)").
 */
import { ApiProblem } from '../../problem';
import type { PriceRulePolicyInput } from '../offer-rules';
import { addPriceRule, deletePriceRule, listPolicies, updatePolicy } from '../policies';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const PROGRESSION = '65f014c3e9dc326dd15edea0';
const STEP_RULE = '65f014c3e9dc326dd15edea1';
const ADDED_RULE = '65f014c3e9dc326dd15edea9';
const POLICIES = `/api/v1/auctions/${ID}/policies`;

const STEPS: PriceRulePolicyInput = {
  type: 'STEP_BASED_OFFER_PRICE_POLICY',
  order: 1,
  windowDuration: 'PT30M',
  steps: [1, 2],
  value: 750,
};
const THREE_PERCENT: PriceRulePolicyInput = {
  type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
  order: 2,
  windowDuration: 'PT20M',
  value: 3,
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the price progression of a saved auction', () => {
  test('is read with its rules, each under its own id, with its place, window and jump guard', async () => {
    const { api, backend } = setupClientAnswering('policies-200-price-progression.json');

    const [progression, ...others] = await listPolicies(api, ID, 'PRICE_PROGRESSION_POLICY');

    expect(backend.onlyCall.path).toBe(POLICIES);
    expect(backend.onlyCall.search).toBe('?policyType=PRICE_PROGRESSION_POLICY');
    expect(others).toHaveLength(0);
    expect(progression).toMatchObject({ id: PROGRESSION });
    const rules = (progression as { policies: Record<string, unknown>[] }).policies;
    expect(rules.map((rule) => [rule.id, rule.order, rule.windowDuration])).toEqual([
      [STEP_RULE, 1, 'PT30M'],
      ['65f014c3e9dc326dd15edea2', 2, 'PT1H'],
      ['65f014c3e9dc326dd15edea3', 3, 'PT0S'],
    ]);
    expect(rules[1]).toMatchObject({ value: 2, jumpGuard: { max: 2000 } });
    expect(rules[2]).toMatchObject({ min: 2, max: 5, jumpGuard: { min: 500, max: 3000 } });
  });
});

describe('one price rule changed', () => {
  test('is sent whole under its own id with the auction’s version, and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('price-rule-put-200.json');

    const saved = await updatePolicy(api, ID, STEP_RULE, STEPS, '"2"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${STEP_RULE}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(STEPS);
    expect(saved.etag).toBe('"3"');
  });

  test('into another kind is refused: a rule keeps its kind', async () => {
    const { api } = setupClientAnswering('price-rule-put-409-type-mismatch.json');

    const problem = await refusalOf(updatePolicy(api, ID, STEP_RULE, THREE_PERCENT, '"3"'));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe('policy-update-type-mismatch');
  });
});

describe('a price rule added', () => {
  test('goes to the progression with the place it takes, and answers its id and the next version', async () => {
    const { api, backend } = setupClientAnswering('price-rule-post-201.json');

    const added = await addPriceRule(api, ID, PROGRESSION, THREE_PERCENT);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${PROGRESSION}/price-rule-policies`);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(THREE_PERCENT);
    expect(added).toEqual({ id: ADDED_RULE, etag: '"7"' });
  });

  test('as the last one is refused, in the backend’s sentence', async () => {
    const { api } = setupClientAnswering('price-rule-post-409-not-before-last.json');

    const problem = await refusalOf(
      addPriceRule(api, ID, PROGRESSION, { ...THREE_PERCENT, order: 6, windowDuration: 'PT0S' }),
    );

    expect(problem.code).toBe('price-progression-policy-malformed');
    expect(problem.detail).toBe('Add new price rule policies before the last one');
  });
});

describe('a price rule deleted', () => {
  test('is named under its progression, and answers the auction’s next version', async () => {
    const { api, backend } = setupClientAnswering('price-rule-delete-200.json');

    const removed = await deletePriceRule(api, ID, PROGRESSION, ADDED_RULE);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(
      `${POLICIES}/${PROGRESSION}/price-rule-policies/${ADDED_RULE}`,
    );
    expect(removed.etag).toBe('"10"');
  });

  test('the only rule cannot be deleted, in the backend’s sentence', async () => {
    const { api } = setupClientAnswering('price-rule-delete-409-only-rule.json');

    const problem = await refusalOf(deletePriceRule(api, ID, PROGRESSION, STEP_RULE));

    expect(problem.code).toBe('price-progression-policy-malformed');
    expect(problem.detail).toBe('The only price rule policy can not be deleted, update it instead');
  });
});

describe('a clock rule, on its own', () => {
  const CLOCK_RULE: PriceRulePolicyInput = {
    type: 'CLOCK_BASED_PRICE_CHANGE_POLICY',
    name: 'Clock rule 1',
    order: 1,
    windowDuration: 'PT30M',
    basis: 'AMOUNT_BASED',
    value: 500,
    duration: 'PT3S',
    thresholdPrice: 8000,
  };

  test('with a tick under five seconds is refused at the tick: a rule sent alone names no list', async () => {
    const { api } = setupClientAnswering('price-rule-put-400-clock-tick.json');

    const problem = await refusalOf(updatePolicy(api, ID, STEP_RULE, CLOCK_RULE, '"5"'));

    expect(problem.status).toBe(400);
    expect(problem.violations).toEqual([
      {
        field: 'tickAtLeastFiveSeconds',
        message: 'The price of a clock must stand for at least 5 seconds between two ticks',
      },
    ]);
  });

  test('a rule of steps is not added to a clocked auction, in the backend’s sentence', async () => {
    const { api } = setupClientAnswering('price-rule-post-409-not-for-mechanism.json');

    const problem = await refusalOf(addPriceRule(api, ID, PROGRESSION, STEPS));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe('policy-not-for-mechanism');
    expect(problem.detail).toBe('Step Based Offer Price Policy does not apply to Clocked auctions');
  });
});
