/**
 * The client every endpoint function calls through. It is `openapi-fetch` typed by the generated
 * `paths`, so a wrong path, a missing `If-Match` or a wrong body does not compile, plus the three
 * things every call needs: the viewer's time zone, the CSRF token, and failures as `ApiProblem`.
 */
import createClient, { type Middleware } from 'openapi-fetch';

import { browserCookies, type CookieSource } from './cookies';
import { problemOfAnswer, problemOfNoAnswer } from './problem';
import type { paths } from './types';

const TIME_ZONE_HEADER = 'X-Time-Zone';
const CSRF_COOKIE = 'XSRF-TOKEN';
const CSRF_HEADER = 'X-XSRF-TOKEN';
const CSRF_PATH = '/api/v1/csrf';
const CSRF_REFUSED = 'csrf-token-invalid';
const READS = ['GET', 'HEAD', 'OPTIONS'];

export interface ClientOptions {
  /** The API's address, without a trailing slash: `http://localhost:8090`. */
  baseUrl: string;
  /** The IANA zone the answers' times are written in. Left out: the zone of this device. */
  timeZone?: string;
  /** Node only (the seed, tests): the jar that keeps the session. A browser keeps its own cookies. */
  cookies?: CookieSource;
}

export type Api = ReturnType<typeof createApiClient>;

export function createApiClient({
  baseUrl,
  timeZone = deviceTimeZone(),
  cookies = browserCookies,
}: ClientOptions) {
  const api = createClient<paths>({ baseUrl, credentials: 'include', fetch: cookies.fetch });
  // A request passes the middlewares first to last, an answer last to first. So an answer reaches
  // `sendCsrfToken` first, which repeats a call whose token was refused, and `throwProblems` last.
  api.use(throwProblems(), sendTimeZone(timeZone), sendCsrfToken(baseUrl, cookies));
  return api;
}

function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The backend writes every time of its answer in this zone, and says so in the same header. */
function sendTimeZone(timeZone: string): Middleware {
  return {
    onRequest({ request }) {
      request.headers.set(TIME_ZONE_HEADER, timeZone);
      return request;
    },
  };
}

/**
 * Every change (not a read) carries the CSRF token: the value of the cookie `XSRF-TOKEN` in the
 * header `X-XSRF-TOKEN`. The token is read from the cookie each time and never kept, because a
 * sign-in replaces it. Without a cookie a token is fetched first. When the backend refuses the
 * token, a new one is fetched and the call is sent once more: a refused call changed nothing.
 */
function sendCsrfToken(baseUrl: string, cookies: CookieSource): Middleware {
  /** A copy of each change on its way, by request id, to send again if its token is refused. */
  const copies = new Map<string, Request>();
  let tokenRequest: Promise<void> | null = null;

  /** Several callers at once share one request for a token. */
  function fetchToken(): Promise<void> {
    tokenRequest ??= cookies
      .fetch(`${baseUrl}${CSRF_PATH}`, { credentials: 'include' })
      .then(() => undefined)
      .finally(() => {
        tokenRequest = null;
      });
    return tokenRequest;
  }

  function withToken(request: Request): Request {
    request.headers.set(CSRF_HEADER, cookies.get(CSRF_COOKIE) ?? '');
    return request;
  }

  return {
    async onRequest({ request, id }) {
      if (READS.includes(request.method)) return undefined;
      if (!cookies.get(CSRF_COOKIE)) await fetchToken();
      copies.set(id, request.clone());
      return withToken(request);
    },

    async onResponse({ response, id }) {
      const copy = copies.get(id);
      copies.delete(id);
      if (!copy || !(await isTokenRefusal(response))) return undefined;
      await fetchToken();
      return cookies.fetch(withToken(copy));
    },

    onError({ id }) {
      copies.delete(id);
    },
  };
}

async function isTokenRefusal(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  const body = await readBody(response.clone());
  return typeof body === 'object' && body !== null && 'code' in body && body.code === CSRF_REFUSED;
}

/** An answer that is not a success is thrown as an `ApiProblem`; so is a call that got no answer. */
function throwProblems(): Middleware {
  return {
    async onResponse({ response }) {
      if (response.ok) return;
      throw problemOfAnswer(response.status, await readBody(response));
    },
    onError() {
      return problemOfNoAnswer();
    },
  };
}

/** The body as JSON, or as text when it is not JSON (a proxy's error page). */
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
