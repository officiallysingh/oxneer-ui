/**
 * The PIN lookups against the running backend, on the places its database is seeded with.
 * Run with `npm run test:live -w @oxneer/api`.
 */
import { getCityOfPinCode, listAreasOfPinCode } from '../places';
import { signIn, signOut } from '../session';
import { newSession, seedAdmin } from '../testing/backend';

const { api } = newSession();
const visitor = newSession().api;

beforeAll(async () => {
  await signIn(api, seedAdmin());
});

afterAll(async () => {
  await signOut(api);
});

test('a PIN code gives its city with the state', async () => {
  const city = await getCityOfPinCode(api, '400001');

  expect(city.name).toEqual(expect.any(String));
  expect(city.state?.name).toEqual(expect.any(String));
});

test('a PIN code gives its areas, each with a name and that PIN code', async () => {
  const areas = await listAreasOfPinCode(api, '400001');

  expect(areas.length).toBeGreaterThan(0);
  expect(areas.every((area) => area.pinCode === '400001' && Boolean(area.name))).toBe(true);
});

test('an unknown PIN code has no city (a 404) and no areas (an empty list)', async () => {
  await expect(getCityOfPinCode(api, '999999')).rejects.toMatchObject({
    status: 404,
    code: 'city-not-found',
  });
  expect(await listAreasOfPinCode(api, '999999')).toEqual([]);
});

test('the lookups need a sign-in', async () => {
  await expect(getCityOfPinCode(visitor, '400001')).rejects.toMatchObject({ status: 401 });
});
