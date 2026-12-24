/**
 * The client against the running backend: the session cookie, the CSRF token, the time zone and
 * the Problems are the real ones. Run with `npm run test:live -w @oxneer/api`.
 */
import { CookieJar, type CookieSource } from '../cookies';
import { createApiClient } from '../client';
import { signIn } from '../session';
import { BASE_URL, newSession, seedAdmin, uniqueName } from '../testing/backend';

describe('without a session', () => {
  test('a call that needs one is the 401 "not signed in"', async () => {
    const { api } = newSession();

    const call = api.GET('/api/v1/users/me/info');

    await expect(call).rejects.toMatchObject({
      status: 401,
      code: 'insufficient-authentication-exception',
    });
  });

  test('a wrong password is the 401 "bad credentials"', async () => {
    const { api } = newSession();

    const call = signIn(api, { username: seedAdmin().username, password: 'not-the-password' });

    await expect(call).rejects.toMatchObject({ status: 401, code: 'bad-credentials-exception' });
  });
});

describe('signed in as the seeded administrator', () => {
  const { api, cookies } = newSession('Asia/Tokyo');
  let userId: string;
  let firstEtag: string;

  beforeAll(async () => {
    const answer = await signIn(api, seedAdmin());
    expect(answer.authenticated).toBe(true);
  });

  test('the sign-in fetched a CSRF token first and left a session', () => {
    expect(cookies.get('XSRF-TOKEN')).toEqual(expect.any(String));
    expect(cookies.entries().length).toBeGreaterThan(1);
  });

  test('the session is read, with times in the zone the client asked for', async () => {
    const { data, response } = await api.GET('/api/v1/users/me/info');

    expect(data?.username).toBe(seedAdmin().username);
    expect(data?.permissions).toContain('platform.superadmin');
    expect(response.headers.get('X-Time-Zone')).toBe('Asia/Tokyo');
  });

  test('a create answers the id of the new record', async () => {
    const { data: roles } = await api.GET('/api/v1/roles');
    const auctionsAdmin = roles?.find((role) => role.name === 'auctions.admin');
    const username = uniqueName('live');

    const { data, response } = await api.POST('/api/v1/users', {
      body: {
        username,
        emailId: `${username}@oxneer.test`,
        firstName: 'Live',
        lastName: 'Test',
        roles: auctionsAdmin?.id ? [auctionsAdmin.id] : [],
      },
    });

    expect(response.status).toBe(201);
    expect(data?.id).toEqual(expect.any(String));
    userId = data?.id ?? '';
  });

  test('a change with the version read is saved and answers the next version', async () => {
    const read = await api.GET('/api/v1/users/{id}', { params: { path: { id: userId } } });
    firstEtag = read.response.headers.get('ETag') ?? '';
    expect(firstEtag).toMatch(/^".+"$/);

    const saved = await api.PATCH('/api/v1/users/{id}', {
      params: { path: { id: userId }, header: { 'If-Match': firstEtag } },
      body: { firstName: 'Changed' },
    });

    expect(saved.data?.successes).toHaveLength(1);
    expect(saved.response.headers.get('ETag')).not.toBe(firstEtag);
  });

  test('a change with the old version is the 409 "resource-changed"', async () => {
    const call = api.PATCH('/api/v1/users/{id}', {
      params: { path: { id: userId }, header: { 'If-Match': firstEtag } },
      body: { firstName: 'Too late' },
    });

    await expect(call).rejects.toMatchObject({ status: 409, code: 'resource-changed' });
  });

  test('a 400 names the broken field', async () => {
    const read = await api.GET('/api/v1/users/{id}', { params: { path: { id: userId } } });

    const call = api.PATCH('/api/v1/users/{id}', {
      params: {
        path: { id: userId },
        header: { 'If-Match': read.response.headers.get('ETag') ?? '' },
      },
      body: { mobileNo: '123' },
    });

    await expect(call).rejects.toMatchObject({
      status: 400,
      violations: [{ field: 'mobileNo', message: expect.any(String) }],
    });
  });

  test('a token the backend refuses is replaced and the change goes through', async () => {
    const wrongOnce = sendsAWrongTokenOnce(cookies);
    const forgetful = createApiClient({ baseUrl: BASE_URL, cookies: wrongOnce });

    const { data } = await forgetful.DELETE('/api/v1/users/{id}', {
      params: { path: { id: userId } },
    });

    expect(wrongOnce.wrongTokensSent).toBe(1);
    expect(data?.successes).toHaveLength(1);
  });

  test('signing out ends the session', async () => {
    await api.POST('/logout');

    await expect(api.GET('/api/v1/users/me/info')).rejects.toMatchObject({ status: 401 });
  });
});

/** The same session, but the first token read is not the cookie's: the backend must refuse it. */
function sendsAWrongTokenOnce(cookies: CookieJar): CookieSource & { wrongTokensSent: number } {
  return {
    wrongTokensSent: 0,
    fetch: cookies.fetch,
    get(name) {
      if (name === 'XSRF-TOKEN' && this.wrongTokensSent === 0) {
        this.wrongTokensSent += 1;
        return 'not-the-token-of-the-cookie';
      }
      return cookies.get(name);
    },
  };
}
