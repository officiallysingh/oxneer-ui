/** The soft close as a policy of its own, added, read, changed and deleted: against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { addPolicy, deletePolicy, updatePolicy } from '../policies';
import type { SoftClosePolicyInput } from '../schedule';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const POLICIES = `/api/v1/auctions/${ID}/policies`;

const SOFT_CLOSE: SoftClosePolicyInput = {
  type: 'SOFT_CLOSE_POLICY',
  reference: 'FROM_AUCTION_END_TIME',
  duration: 'PT2M',
  limit: 5,
};

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('a soft close added to a scheduled open auction', () => {
  test('is posted whole, without the auction’s version, and answers its id and the next version', async () => {
    const { api, backend } = setupClientAnswering('policy-post-201-soft-close.json');

    const saved = await addPolicy(api, ID, SOFT_CLOSE);

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe(POLICIES);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(SOFT_CLOSE);
    expect(saved).toEqual({ id: ID, etag: '"4"' });
  });

  test('reads back among the policies, with the latest close its limit allows', async () => {
    const { api } = setupClientAnswering('auction-with-soft-close-200.json');

    const { data: auction } = await getAuction(api, ID);

    expect(
      (auction.policies ?? []).find((policy) => 'SOFT_CLOSE_POLICY' in (policy.type ?? {})),
    ).toEqual(
      expect.objectContaining({
        id: ID,
        reference: { FROM_AUCTION_END_TIME: 'From Auction End Time' },
        duration: 'PT2M',
        limit: 5,
      }),
    );
    expect(auction.latestPossibleClose).toBe('2027-12-20T12:10:00+05:30');
  });

  test('of under a minute is refused at a property without the schedule’s prefix', async () => {
    const { api } = setupClientAnswering('policy-post-400-soft-close-too-short.json');

    const refusal = await refusalOf(addPolicy(api, ID, { ...SOFT_CLOSE, duration: 'PT30S' }));

    expect(refusal.status).toBe(400);
    expect(refusal.violations).toEqual([
      { field: 'extensionAtLeastAMinute', message: 'A soft close must add at least 1 minute' },
    ]);
  });

  test.each([
    [
      'policy-post-409-soft-close-already-exists.json',
      'policy-already-exists',
      'Soft Close Policy already exists in the Auction',
    ],
    [
      'policy-post-409-soft-close-needs-offer-rules.json',
      'soft-close-needs-offer-rules',
      'Soft close applies to the Open mechanism only: set the offer rules first, then add it',
    ],
  ])('%s: refused by its code, in the backend’s sentence', async (answer, code, detail) => {
    const { api } = setupClientAnswering(answer);

    const refusal = await refusalOf(addPolicy(api, ID, SOFT_CLOSE));

    expect(refusal.status).toBe(409);
    expect(refusal.code).toBe(code);
    expect(refusal.detail).toBe(detail);
  });
});

describe('a saved soft close', () => {
  test('is changed under its own id, whole, with the auction’s version', async () => {
    const { api, backend } = setupClientAnswering('policy-put-200-soft-close.json');
    const changed: SoftClosePolicyInput = {
      type: 'SOFT_CLOSE_POLICY',
      reference: 'FROM_LATEST_OFFER_TIME',
      duration: 'PT3M',
      limit: 4,
    };

    const saved = await updatePolicy(api, ID, ID, changed, '"5"');

    expect(backend.onlyCall.method).toBe('PUT');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"5"');
    expect(JSON.parse(String(backend.onlyCall.body))).toEqual(changed);
    expect(saved.etag).toBe('"6"');
  });

  test('changed to under a minute is refused at the same property', async () => {
    const { api } = setupClientAnswering('policy-put-400-soft-close-too-short.json');

    const refusal = await refusalOf(
      updatePolicy(api, ID, ID, { ...SOFT_CLOSE, duration: 'PT30S' }, '"4"'),
    );

    expect(refusal.violations).toEqual([
      { field: 'extensionAtLeastAMinute', message: 'A soft close must add at least 1 minute' },
    ]);
  });

  test('is deleted without the auction’s version, and answers the next one', async () => {
    const { api, backend } = setupClientAnswering('policy-delete-200-soft-close.json');

    const saved = await deletePolicy(api, ID, ID);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`${POLICIES}/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(saved.etag).toBe('"10"');
  });
});
