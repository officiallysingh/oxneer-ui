/** Changing an auction with its version, against the answers recorded from the backend. */
import { updateAuction } from '../basics';
import { isApiProblem } from '../../problem';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';

describe('changing an auction', () => {
  test('sends what changes with the version it was read at, and answers the next version', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-200.json');

    const written = await updateAuction(api, ID, { description: 'Changed once' }, '"1"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/auctions/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"1"');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ description: 'Changed once' });
    expect(written.etag).toBe('"2"');
  });

  test('a setup that changed since it was read: refused with resource-changed, and no version', async () => {
    const { api } = setupClientAnswering('auction-patch-409-resource-changed.json');

    const problem = await updateAuction(
      api,
      ID,
      { description: 'From the old version' },
      '"1"',
    ).catch((thrown: unknown) => thrown);

    expect(isApiProblem(problem) && problem.is('resource-changed')).toBe(true);
    expect(problem).toMatchObject({ status: 409 });
  });

  test('a published auction: refused with auction-setup-frozen and the platform’s sentence', async () => {
    const { api } = setupClientAnswering('auction-patch-409-setup-frozen.json');

    await expect(updateAuction(api, ID, { description: 'Too late' }, '"4"')).rejects.toMatchObject({
      status: 409,
      code: 'auction-setup-frozen',
      detail: 'Auction update not allowed at this stage',
    });
  });
});
