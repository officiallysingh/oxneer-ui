/** A stand-in for the backend, for tests of the client and of the endpoint functions. */
import { createApiClient, type Api } from '../client';
import type { CookieSource } from '../cookies';
import { recordedAnswer, responseOf } from './recorded';

export const CSRF_PATH = '/api/v1/csrf';
const BASE_URL = 'http://backend.test';

export interface SeenRequest {
  method: string;
  path: string;
  /** The query string with its `?`, or an empty string. */
  search: string;
  headers: Headers;
  body: string;
}

/**
 * Stands in for the backend and for the cookie store. It answers from a list given by the test,
 * hands out a new CSRF token at `/api/v1/csrf`, and notes every request it gets.
 */
export class FakeBackend implements CookieSource {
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
    const url = new URL(request.url);
    const seen: SeenRequest = {
      method: request.method,
      path: url.pathname,
      search: url.search,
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

  /** Every request as `METHOD /path`, in order. */
  get paths(): string[] {
    return this.requests.map((request) => `${request.method} ${request.path}`);
  }

  /** The one request to the API the test made (the token request aside). */
  get onlyCall(): SeenRequest {
    const calls = this.requests.filter((request) => request.path !== CSRF_PATH);
    const [call] = calls;
    if (!call || calls.length !== 1) throw new Error(`Expected one call, saw ${calls.length}`);
    return call;
  }
}

/** A client whose backend answers the given recorded answers (file names of openapi/answers), in order. */
export function clientAnswering(...files: string[]): { api: Api; backend: FakeBackend } {
  const answers = files.map((file) => responseOf(recordedAnswer(file)));
  const backend = new FakeBackend('token', answers);
  const api = createApiClient({ baseUrl: BASE_URL, timeZone: 'Asia/Kolkata', cookies: backend });
  return { api, backend };
}
