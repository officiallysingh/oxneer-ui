/** The policy calls of a saved auction, against the answers recorded from the backend. */
import { ApiProblem } from '../../problem';
import { addPolicy, deletePolicy, listPolicies, updatePolicy } from '../policies';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const POLICIES = `/api/v1/auctions/${ID}/policies`;
const RESERVE = {
  type: 'RESERVE_PRICE_POLICY',
  basis: 'AMOUNT_BASED',
  value: 5000,
  visibility: 'HIDDEN',
} as const;

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the policies of one kind', () => {
  test('are asked for by the kind, and answered with their labels', async () => {
    const { api, backend } = setupClientAnswering('policies-reserve-200.json');

    const policies = await listPolicies(api, ID, 'RESERVE_PRICE_POLICY');

    expect(backend.onlyCall.path).toBe(POLICIES);
    expect(backend.onlyCall.search).toBe('?policyType=RESERVE_PRICE_POLICY');
    expect(policies).toEqual([
      expect.objectContaining({
        id: ID,
        type: { RESERVE_PRICE_POLICY: 'Reserve Price Policy' },
        basis: { AMOUNT_BASED: 'Amount Based' },
        value: 5000,
        visibility: { VISIBLE: 'Visible' },
      }),
    ]);
  });

  test('an auction without one answers an empty list', async () => {
    const { api } = setupClientAnswering('policies-reserve-200-none.json');

    expect(await listPolicies(api, ID, 'RESERVE_PRICE_POLICY')).toEqual([]);
  });

  test('without a kind every policy is asked for', async () => {
    const { api, backend } = setupClientAnswering('policies-reserve-200.json');

    await listPolicies(api, ID);

    expect(backend.onlyCall.search).toBe('');
  });
});

describe('adding a policy', () => {
  test('sends the policy whole and answers its id with the auction’s new version', async () => {
    const { api, backend } = setupClientAnswering('policy-add-201.json');

    const added = await addPolicy(api, ID, RESERVE);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(POLICIES);
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(RESERVE);
    expect(added).toEqual({ id: ID, etag: '"2"' });
  });

  test('an amount with more decimals than the currency has is refused with a sentence', async () => {
    const { api } = setupClientAnswering('policy-add-409-amount-too-precise.json');

    const problem = await refusalOf(addPolicy(api, ID, { ...RESERVE, value: 5000.005 }));

    expect(problem.status).toBe(409);
    expect(problem.code).toBe('policy-amount-too-precise');
    expect(problem.detail).toBe(
      'The amount ₹5000.005 of Reserve Price Policy has more decimals than the currency allows (2)',
    );
  });

  test('a kind the auction has already is refused', async () => {
    const { api } = setupClientAnswering('policy-add-409-already-exists.json');

    const problem = await refusalOf(addPolicy(api, ID, RESERVE));

    expect(problem.code).toBe('policy-already-exists');
    expect(problem.detail).toBe('Reserve Price Policy already exists in the Auction');
  });
});

describe('changing a policy', () => {
  test('names the auction’s version and answers the new one', async () => {
    const { api, backend } = setupClientAnswering('policy-update-200.json');

    const changed = await updatePolicy(api, ID, ID, { ...RESERVE, value: 7000 }, '"2"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ ...RESERVE, value: 7000 });
    expect(changed).toEqual({ id: undefined, etag: '"3"' });
  });

  test('a version that is no longer the auction’s is refused as changed', async () => {
    const { api } = setupClientAnswering('policy-update-409-changed.json');

    const problem = await refusalOf(updatePolicy(api, ID, ID, RESERVE, '"2"'));

    expect(problem.status).toBe(409);
    expect(problem.is('resource-changed')).toBe(true);
  });

  test('a too precise amount is refused with the same sentence as on an add', async () => {
    const { api } = setupClientAnswering('policy-update-409-amount-too-precise.json');

    const problem = await refusalOf(
      updatePolicy(api, ID, ID, { ...RESERVE, value: 7000.005 }, '"3"'),
    );

    expect(problem.code).toBe('policy-amount-too-precise');
    expect(problem.detail).toContain('₹7000.005');
  });
});

describe('removing a policy', () => {
  test('sends no version and answers the auction’s new one', async () => {
    const { api, backend } = setupClientAnswering('policy-delete-200.json');

    const removed = await deletePolicy(api, ID, ID);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(removed).toEqual({ id: undefined, etag: '"2"' });
  });

  test('one that is gone already is not found', async () => {
    const { api } = setupClientAnswering('policy-delete-404-not-found.json');

    const problem = await refusalOf(deletePolicy(api, ID, ID));

    expect(problem.status).toBe(404);
    expect(problem.code).toBe('policy-not-found');
  });
});
