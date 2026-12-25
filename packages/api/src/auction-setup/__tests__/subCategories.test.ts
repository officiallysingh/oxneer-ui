/** What an auction is listed under, against the answers recorded from the backend. */
import { getAuction } from '../../auctions';
import { ApiProblem } from '../../problem';
import { createAuction, updateAuction, type AuctionCreation } from '../basics';
import { listSubCategories } from '../model';
import { setupClientAnswering } from './recorded';

const ID = '65f014c3e9dc326dd15edef7';
const GOODS = '65f014c3e9dc326dd15ede01';
const SERVICES = '65f014c3e9dc326dd15ede02';
const LOT_01 = '65f014c3e9dc326dd15ede11';
const LOT_02 = '65f014c3e9dc326dd15ede12';
const SERVICE_B = '65f014c3e9dc326dd15ede22';

async function refusalOf(call: Promise<unknown>): Promise<ApiProblem> {
  const error = await call.then(
    () => null,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiProblem)) throw new Error('The call was not refused.');
  return error;
}

describe('the sub-categories to choose from', () => {
  test('are asked for with their categories', async () => {
    const { api, backend } = setupClientAnswering('master-sub-categories-200.json');

    const subCategories = await listSubCategories(api);

    expect(backend.onlyCall.path).toBe('/api/v1/master/sub-categories');
    expect(backend.onlyCall.headers.get('X-Expand')).toBe('true');
    expect(subCategories[0]).toEqual({
      id: LOT_01,
      name: 'Setup lot 01',
      icon: 'FaBox',
      category: { id: GOODS, name: 'Setup test goods', icon: 'FaBoxOpen' },
    });
    expect(subCategories.map((one) => one.category?.id)).toEqual([GOODS, GOODS, SERVICES]);
  });
});

describe('what an auction is listed under', () => {
  test('is read as the auction holds it: its categories, and each sub-category with its category’s id', async () => {
    const { api } = setupClientAnswering('auction-sub-categories-200.json');

    const { data: auction } = await getAuction(api, ID, []);

    expect(auction.categories).toEqual([
      { id: GOODS, name: 'Setup test goods', icon: 'FaBoxOpen' },
      { id: SERVICES, name: 'Setup test services', icon: 'FaBoxOpen' },
    ]);
    expect(auction.subCategories).toEqual([
      { id: LOT_01, name: 'Setup lot 01', icon: 'FaBox', category: { id: GOODS } },
      { id: LOT_02, name: 'Setup lot 02', icon: 'FaBox', category: { id: GOODS } },
      { id: SERVICE_B, name: 'Setup service B', icon: 'FaBox', category: { id: SERVICES } },
    ]);
  });

  test('a new auction named under one the backend does not know is not found, with a sentence', async () => {
    const { api } = setupClientAnswering('auction-create-404-sub-category-not-found.json');

    const problem = await refusalOf(createAuction(api, { subCategories: [ID] } as AuctionCreation));

    expect(problem.status).toBe(404);
    expect(problem.code).toBe('auction-sub-category-not-found');
    expect(problem.detail).toBe(
      `Sub-category ${ID} does not exist. Choose a sub-category from the list and try again`,
    );
  });

  test('a change to one the backend does not know is refused the same way', async () => {
    const { api, backend } = setupClientAnswering('auction-patch-404-sub-category-not-found.json');

    const problem = await refusalOf(updateAuction(api, ID, { subCategories: [LOT_01, ID] }, '"2"'));

    expect(JSON.parse(String(backend.onlyCall.body))).toEqual({ subCategories: [LOT_01, ID] });
    expect(problem.code).toBe('auction-sub-category-not-found');
  });

  test('more than fifteen, or none: a violation of subCategories', async () => {
    const { api } = setupClientAnswering('auction-patch-400-sub-categories.json');

    const problem = await refusalOf(updateAuction(api, ID, { subCategories: [] }, '"2"'));

    expect(problem.status).toBe(400);
    expect(problem.violations).toEqual([
      { field: 'subCategories', message: 'An auction is listed under 1 to 15 sub categories' },
    ]);
  });
});
