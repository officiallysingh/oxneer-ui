import { createApiClient } from '../client';
import type { CookieSource } from '../cookies';
import { ApiProblem } from '../problem';
import { recordedAnswer, responseOf } from './recorded';

const BASE_URL = 'http://backend.test';
const CSRF_PATH = '/api/v1/csrf';

interface SeenRequest {
  method: string;
  path: string;
  headers: Headers;
  body: string;
}

/**
 * Stands in for the backend and for the cookie store. It answers from a list given by the test,
 * hands out a new CSRF token at `/api/v1/csrf`, and notes every request it gets.
 */
class FakeBackend implements CookieSource {
  readonly requests: SeenRequest[] = [];
  private tokensGiven = 0;

  constructor(
    private token: string | null,
    private readonly answers: Response[],
  ) {}

  get(name: string): string | null {
    return name === 'XSRF-TOKEN' ? this.token : null;
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const seen: SeenRequest = {
      method: request.method,
      path: new URL(request.url).pathname,
      headers: request.headers,
      body: await request.text(),
    };
    this.requests.push(seen);

    if (seen.path === CSRF_PATH) {
      this.tokensGiven += 1;
      this.token = `token-${this.tokensGiven}`;
      return new Response(null, { status: 204 });
    }
    const answer = this.answers.shift();
    if (!answer) throw new TypeError('fetch failed');
    return answer;
  };

  get paths(): string[] {
    return this.requests.map((request) => `${request.method} ${request.path}`);
  }
}

function clientFor(backend: FakeBackend) {
  return createApiClient({ baseUrl: BASE_URL, timeZone: 'Asia/Kolkata', cookies: backend });
}

function ok(body: unknown = { successes: ['Done'] }): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function recorded(file: string): Response {
  return responseOf(recordedAnswer(file));
}

function generateCode(api: ReturnType<typeof clientFor>, subject = 'someone@oxneer.test') {
  return api.POST('/api/v1/verification-codes/generate', { body: { subject } });
}

describe('the CSRF token', () => {
  test('a change sends the token of the cookie', async () => {
    const backend = new FakeBackend('token-from-cookie', [ok()]);

    await generateCode(clientFor(backend));

    expect(backend.paths).toEqual(['POST /api/v1/verification-codes/generate']);
    expect(backend.requests[0]?.headers.get('X-XSRF-TOKEN')).toBe('token-from-cookie');
  });

  test('without a cookie a token is fetched before the change', async () => {
    const backend = new FakeBackend(null, [ok()]);

    await generateCode(clientFor(backend));

    expect(backend.paths).toEqual(['GET /api/v1/csrf', 'POST /api/v1/verification-codes/generate']);
    expect(backend.requests[1]?.headers.get('X-XSRF-TOKEN')).toBe('token-1');
  });

  test('a read sends no token and fetches none', async () => {
    const backend = new FakeBackend(null, [ok({ username: 'someone' })]);

    await clientFor(backend).GET('/api/v1/users/me/info');

    expect(backend.paths).toEqual(['GET /api/v1/users/me/info']);
    expect(backend.requests[0]?.headers.has('X-XSRF-TOKEN')).toBe(false);
  });

  test('changes started together share one request for a token', async () => {
    const backend = new FakeBackend(null, [ok(), ok()]);
    const api = clientFor(backend);

    await Promise.all([generateCode(api), generateCode(api)]);

    expect(backend.paths.filter((path) => path === 'GET /api/v1/csrf')).toHaveLength(1);
  });

  test('a refused token is replaced and the change sent once more, body and all', async () => {
    const backend = new FakeBackend('stale-token', [
      recorded('190-change-without-csrf-token.json'),
      ok({ successes: ['Sent'] }),
    ]);

    const result = await generateCode(clientFor(backend), 'again@oxneer.test');

    expect(backend.paths).toEqual([
      'POST /api/v1/verification-codes/generate',
      'GET /api/v1/csrf',
      'POST /api/v1/verification-codes/generate',
    ]);
    const [first, , second] = backend.requests;
    expect(first?.headers.get('X-XSRF-TOKEN')).toBe('stale-token');
    expect(second?.headers.get('X-XSRF-TOKEN')).toBe('token-1');
    expect(second?.body).toBe(JSON.stringify({ subject: 'again@oxneer.test' }));
    expect(second?.headers.get('Content-Type')).toBe('application/json');
    expect(result.data).toEqual({ successes: ['Sent'] });
  });

  test('a token refused twice is a problem; the change is not sent a third time', async () => {
    const backend = new FakeBackend('stale-token', [
      recorded('190-change-without-csrf-token.json'),
      recorded('190-change-without-csrf-token.json'),
    ]);

    const call = generateCode(clientFor(backend));

    await expect(call).rejects.toMatchObject({ status: 403, code: 'csrf-token-invalid' });
    expect(backend.paths).toHaveLength(3);
  });

  test('another 403 is not taken for a refused token', async () => {
    const backend = new FakeBackend('token', [recorded('182-forbidden-users.json')]);

    const call = generateCode(clientFor(backend));

    await expect(call).rejects.toMatchObject({ code: 'authorization-denied-exception' });
    expect(backend.paths).toHaveLength(1);
  });
});

describe('the time zone', () => {
  test('every call names the zone its times should come in', async () => {
    const backend = new FakeBackend('stale-token', [
      ok({ username: 'someone' }),
      recorded('190-change-without-csrf-token.json'),
      ok(),
    ]);
    const api = clientFor(backend);

    await api.GET('/api/v1/users/me/info');
    await generateCode(api);

    const callsToTheApi = backend.requests.filter((request) => request.path !== CSRF_PATH);
    expect(callsToTheApi).toHaveLength(3);
    for (const request of callsToTheApi) {
      expect(request.headers.get('X-Time-Zone')).toBe('Asia/Kolkata');
    }
  });

  test('left out, it is the zone of this device', async () => {
    const backend = new FakeBackend(null, [ok({ username: 'someone' })]);
    const api = createApiClient({ baseUrl: BASE_URL, cookies: backend });

    await api.GET('/api/v1/users/me/info');

    expect(backend.requests[0]?.headers.get('X-Time-Zone')).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });
});

describe('a call that fails', () => {
  test('throws the Problem the backend answered', async () => {
    const backend = new FakeBackend('token', [recorded('176-user-patch-stale.json')]);

    const call = clientFor(backend).PATCH('/api/v1/users/{id}', {
      params: { path: { id: 'u1' }, header: { 'If-Match': '"1"' } },
      body: { firstName: 'Asha' },
    });

    await expect(call).rejects.toBeInstanceOf(ApiProblem);
    await expect(call).rejects.toMatchObject({ status: 409, code: 'resource-changed' });
  });

  test('throws "network-error" when no answer comes', async () => {
    const backend = new FakeBackend('token', []);

    const call = clientFor(backend).GET('/api/v1/users/me/info');

    await expect(call).rejects.toMatchObject({ status: 0, code: 'network-error' });
  });

  test('throws "not-a-problem" for an error page of a proxy', async () => {
    const backend = new FakeBackend('token', [
      new Response('<html>Bad Gateway</html>', { status: 502 }),
    ]);

    const call = clientFor(backend).GET('/api/v1/users/me/info');

    await expect(call).rejects.toMatchObject({ status: 502, code: 'not-a-problem' });
  });

  test('a success carries its data and the answer with its headers', async () => {
    const backend = new FakeBackend('token', [recorded('173-user-one.json')]);

    const result = await clientFor(backend).GET('/api/v1/users/{id}', {
      params: { path: { id: 'u1' } },
    });

    expect(result.data?.username).toBeDefined();
    expect(result.response.headers.get('ETag')).toBe(recordedAnswer('173-user-one.json').etag);
  });
});
