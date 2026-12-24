/**
 * The endpoint functions against recorded answers: each sends the call the backend expects and
 * gives back what the screen needs. `npm run test:live` runs the same functions against the backend.
 */
import { getAuction, listAuctions, listAuctionsNeedingAttention } from '../auctions';
import { getDefinitionRevision } from '../definitions';
import { PIN_CODE, getCityOfPinCode, listAreasOfPinCode } from '../places';
import { getSession, signIn, signOut } from '../session';
import {
  createUser,
  deleteUser,
  getUser,
  isUserAvailable,
  listUsers,
  resetUserPassword,
  updateUser,
} from '../users';
import { nameOf } from '../wire';
import { clientAnswering } from '../testing/fake-backend';
import { recordedAnswer } from '../testing/recorded';

describe('the session', () => {
  test('signIn posts the credentials as a form', async () => {
    const { api, backend } = clientAnswering('001-login-superadmin.json');

    const answer = await signIn(api, { username: 'asha', password: 'p&ss word' });

    expect(backend.onlyCall.method).toBe('POST');
    expect(backend.onlyCall.path).toBe('/login');
    expect(backend.onlyCall.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(backend.onlyCall.body).toBe('username=asha&password=p%26ss+word');
    expect(answer.authenticated).toBe(true);
  });

  test('signIn throws the 401 of a wrong password', async () => {
    const { api } = clientAnswering('187-login-probe-aucjduig.json');

    const call = signIn(api, { username: 'asha', password: 'wrong' });

    await expect(call).rejects.toMatchObject({ status: 401, code: 'bad-credentials-exception' });
  });

  test('getSession gives the user with the permissions by name', async () => {
    const { api, backend } = clientAnswering('020-me-auctioneer.json');

    const session = await getSession(api);

    expect(backend.paths).toEqual(['GET /api/v1/users/me/info']);
    expect(session.username).toBe('probe.aucjduig');
    expect(session.permissions).toContain('auctions.basic.update.status.publish');
  });

  test('signOut is a POST', async () => {
    const { api, backend } = clientAnswering('184-logout.json');

    await signOut(api);

    expect(backend.paths).toEqual(['POST /logout']);
  });
});

describe('users', () => {
  test('listUsers sends the filters, the page and the sort, and asks for roles and permissions', async () => {
    const { api, backend } = clientAnswering('179-users-list.json');

    const page = await listUsers(api, {
      phrases: ['probe', 'auctioneer'],
      enabled: true,
      page: 1,
      size: 20,
      sort: ['username,asc'],
    });

    const query = new URLSearchParams(backend.onlyCall.search);
    expect(query.getAll('phrases')).toEqual(['probe', 'auctioneer']);
    expect(query.get('enabled')).toBe('true');
    expect(query.get('page')).toBe('1');
    expect(query.get('size')).toBe('20');
    expect(query.getAll('sort')).toEqual(['username,asc']);
    expect(backend.onlyCall.headers.get('x-expand')).toBe('roles, permissions');
    expect(page.content.length).toBeGreaterThan(0);
    expect(page.page.totalRecords).toBeGreaterThanOrEqual(page.content.length);
    expect(page.content[0]?.username).toEqual(expect.any(String));
  });

  test('getUser gives the user with the version to send back', async () => {
    const recorded = recordedAnswer('173-user-one.json');
    const { api, backend } = clientAnswering('173-user-one.json');

    const user = await getUser(api, 'u1');

    expect(backend.onlyCall.path).toBe('/api/v1/users/u1');
    expect(backend.onlyCall.headers.get('x-expand')).toBe('roles, permissions');
    expect(user.etag).toBe(recorded.etag);
    expect(user.data.username).toEqual(expect.any(String));
  });

  test('createUser gives the id of the new user', async () => {
    const { api, backend } = clientAnswering('010-create-user.json');

    const created = await createUser(api, {
      username: 'asha',
      emailId: 'asha@oxneer.test',
      firstName: 'Asha',
      lastName: 'Rao',
    });

    expect(backend.onlyCall.method).toBe('POST');
    expect(JSON.parse(backend.onlyCall.body)).toMatchObject({ username: 'asha' });
    expect(created.id).toEqual(expect.any(String));
  });

  test('updateUser sends the version as If-Match and gives the next one', async () => {
    const recorded = recordedAnswer('175-user-patch.json');
    const { api, backend } = clientAnswering('175-user-patch.json');

    const saved = await updateUser(api, 'u1', { firstName: 'Asha' }, '"3"');

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe('/api/v1/users/u1');
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"3"');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ firstName: 'Asha' });
    expect(saved.etag).toBe(recorded.etag);
  });

  test('updateUser throws "resource-changed" for a version that is no longer the record’s', async () => {
    const { api } = clientAnswering('176-user-patch-stale.json');

    const call = updateUser(api, 'u1', { firstName: 'Asha' }, '"1"');

    await expect(call).rejects.toMatchObject({ status: 409, code: 'resource-changed' });
  });

  test('deleteUser and resetUserPassword name the user in the path', async () => {
    const { api, backend } = clientAnswering('184-logout.json', '184-logout.json');

    await deleteUser(api, 'u1');
    await resetUserPassword(api, 'u1');

    expect(backend.paths).toEqual([
      'DELETE /api/v1/users/u1',
      'POST /api/v1/users/u1/password-reset',
    ]);
  });

  test('isUserAvailable is true only when the backend says so', async () => {
    const { api, backend } = clientAnswering('184-logout.json');

    const available = await isUserAvailable(api, { username: 'asha' });

    expect(backend.onlyCall.path).toBe('/api/v1/users/availability');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ username: 'asha' });
    expect(available).toBe(false);
  });
});

describe('auctions', () => {
  test('listAuctions sends the statuses and asks for the parts named', async () => {
    const { api, backend } = clientAnswering('151-auctions-list-all.json');

    const page = await listAuctions(api, { statuses: ['LIVE', 'PUBLISHED'], size: 30 }, ['unit']);

    const query = new URLSearchParams(backend.onlyCall.search);
    expect(query.getAll('statuses')).toEqual(['LIVE', 'PUBLISHED']);
    expect(backend.onlyCall.headers.get('x-expand')).toBe('unit');
    expect(page.content.length).toBeGreaterThan(0);
    for (const auction of page.content) {
      expect(nameOf(auction.status.type)).toEqual(expect.any(String));
    }
  });

  test('listAuctions asks for no part unless told', async () => {
    const { api, backend } = clientAnswering('086-auctions-list.json');

    await listAuctions(api);

    expect(backend.onlyCall.headers.has('x-expand')).toBe(false);
  });

  test('getAuction gives the whole auction with its setup’s version', async () => {
    const recorded = recordedAnswer('031-auction-scheduled-expanded.json');
    const { api, backend } = clientAnswering('031-auction-scheduled-expanded.json');

    const auction = await getAuction(api, 'a1');

    expect(backend.onlyCall.path).toBe('/api/v1/auctions/a1');
    expect(backend.onlyCall.headers.get('x-expand')).toBe('*');
    expect(auction.etag).toBe(recorded.etag);
    expect(nameOf(auction.data.status.type)).toBe('SCHEDULED');
    expect(auction.data.policies?.length).toBeGreaterThan(0);
  });

  test('listAuctionsNeedingAttention gives the list as it is', async () => {
    const { api, backend } = clientAnswering('085-needs-attention.json');

    const waiting = await listAuctionsNeedingAttention(api);

    expect(backend.paths).toEqual(['GET /api/v1/auctions/needs-attention']);
    expect(Array.isArray(waiting)).toBe(true);
  });
});

describe('definitions', () => {
  test('getDefinitionRevision reads the properties of one revision', async () => {
    const { api, backend } = clientAnswering('217-definition-form-revision.json');

    const definition = await getDefinitionRevision(api, '6b2d003a72f8aec7728fee7d', 1);

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe(
      '/api/v1/meta-data/managed-types/6b2d003a72f8aec7728fee7d/revisions/1',
    );
    expect(definition.revision).toBe(1);
    expect(definition.properties?.map((property) => property.name)).toEqual([
      'occupation',
      'email',
      'experience',
      'turnover',
      'registered',
      'category',
      'since',
      'licence',
      'office',
      'warehouse',
      'company',
      'brands',
      'references',
    ]);
  });

  test('getDefinitionRevision throws the 404 of a revision the definition does not have', async () => {
    const { api, backend } = clientAnswering('219-definition-revision-not-found.json');

    const call = getDefinitionRevision(api, '6b2d003a72f8aec7728fee7d', 99);

    await expect(call).rejects.toMatchObject({
      status: 404,
      code: 'managed-type-revision-not-found',
    });
    expect(backend.onlyCall.path).toBe(
      '/api/v1/meta-data/managed-types/6b2d003a72f8aec7728fee7d/revisions/99',
    );
  });
});

describe('places', () => {
  test('getCityOfPinCode asks for the city with its state', async () => {
    const { api, backend } = clientAnswering('220-city-of-pin-code.json');

    const city = await getCityOfPinCode(api, '400001');

    expect(backend.onlyCall.method).toBe('GET');
    expect(backend.onlyCall.path).toBe('/api/v1/master/cities/pin-code/400001');
    expect(backend.onlyCall.headers.get('x-expand')).toBe('state');
    expect(city.name).toBe('Mumbai');
    expect(city.state?.name).toBe('Maharashtra');
  });

  test('getCityOfPinCode throws the 404 of a PIN code the backend does not know', async () => {
    const { api } = clientAnswering('222-city-of-pin-code-not-found.json');

    const call = getCityOfPinCode(api, '999999');

    await expect(call).rejects.toMatchObject({ status: 404, code: 'city-not-found' });
  });

  test('the backend refuses the areas together with the city, so they are never asked for there', () => {
    const refusal = recordedAnswer('224-city-of-pin-code-expand-refused.json');

    expect(refusal.status).toBe(400);
    expect(refusal.body).toMatchObject({ code: 'invalid-expand-header' });
  });

  test('listAreasOfPinCode answers the areas that share the PIN code', async () => {
    const { api, backend } = clientAnswering('221-areas-of-pin-code.json');

    const areas = await listAreasOfPinCode(api, '400001');

    expect(backend.onlyCall.path).toBe('/api/v1/master/areas/pin-code/400001');
    expect(areas.length).toBe(6);
    expect(areas.every((area) => area.pinCode === '400001' && Boolean(area.name))).toBe(true);
  });

  test('listAreasOfPinCode answers none for a PIN code the backend does not know', async () => {
    const { api } = clientAnswering('223-areas-of-pin-code-none.json');

    expect(await listAreasOfPinCode(api, '999999')).toEqual([]);
  });

  test.each([
    ['400001', true],
    ['125076', true],
    ['012345', false],
    ['40000', false],
    ['4000011', false],
    ['40000a', false],
    ['', false],
  ])('%s is a whole PIN code: %s', (text, whole) => {
    expect(PIN_CODE.test(text)).toBe(whole);
  });
});
