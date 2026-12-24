/**
 * Where the client's cookies are. A browser keeps them itself, so there the client only reads the
 * one cookie a script may read (the CSRF token). Node has no cookie store: the seed and the tests
 * give the client a `CookieJar`.
 */

export interface CookieSource {
  /** The value of a cookie the client may read, or null. */
  get(name: string): string | null;
  /** The `fetch` that sends and keeps the cookies. */
  fetch: typeof fetch;
}

/** The browser's own cookies. On the server (no `document`) there are none. */
export const browserCookies: CookieSource = {
  get(name) {
    if (typeof document === 'undefined') return null;
    const prefix = `${name}=`;
    const cookie = document.cookie.split('; ').find((entry) => entry.startsWith(prefix));
    return cookie ? decodeURIComponent(cookie.slice(prefix.length)) || null : null;
  },
  fetch: (input, init) => fetch(input, init),
};

/**
 * The cookies of one signed-in user in Node. It talks to one server only (the API), so it keeps
 * a cookie by its name and ignores domain and path.
 */
export class CookieJar implements CookieSource {
  private readonly cookies = new Map<string, string>();

  get(name: string): string | null {
    return this.cookies.get(name) ?? null;
  }

  set(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  /** Every cookie as `[name, value]`, for example to give a browser the same session. */
  entries(): [string, string][] {
    return [...this.cookies.entries()];
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    if (this.cookies.size > 0) request.headers.set('Cookie', this.cookieHeader());

    const answer = await fetch(request);

    for (const setCookie of answer.headers.getSetCookie()) this.keep(setCookie);
    return answer;
  };

  private cookieHeader(): string {
    return this.entries()
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }

  /** Keeps one `Set-Cookie` line; a cookie set to nothing or to an age of 0 is removed. */
  private keep(setCookie: string): void {
    const [pair = '', ...attributes] = setCookie.split(';').map((part) => part.trim());
    const separator = pair.indexOf('=');
    if (separator < 1) return;
    const name = pair.slice(0, separator);
    const value = pair.slice(separator + 1);

    const isRemoval =
      value === '' || attributes.some((attribute) => /^max-age=0$/i.test(attribute));
    if (isRemoval) this.cookies.delete(name);
    else this.cookies.set(name, value);
  }
}
