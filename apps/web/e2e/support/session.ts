/**
 * A signed-in user of the real backend, for the seed and for the browser.
 *
 * The seed talks to the API through `@oxneer/api`, with the user's cookies in a `CookieJar`. The
 * browser is not signed in a second time: it gets the same two cookies (the session and the CSRF
 * token), so a test starts on the page it is about. A second sign-in would also end the first
 * session, the backend allows a user one.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BrowserContext } from '@playwright/test';
import { CookieJar, createApiClient, getSession, signIn } from '@oxneer/api';
import type { Api, Credentials, SessionInfo } from '@oxneer/api';
import { BASE_URL } from '@oxneer/api/testing';

/** The one cookie a page's script reads; every other cookie of a session is hidden from it. */
const CSRF_COOKIE = 'XSRF-TOKEN';

/** The folder of `scripts/backend.mjs`, which git ignores: the sessions of a run are kept there. */
const RUN_FOLDER = path.join(__dirname, '..', '..', '..', '..', '.backend', 'e2e');

export interface ApiSession {
  api: Api;
  cookies: CookieJar;
}

type StoredCookies = Record<string, string>;

function sessionWith(cookies: CookieJar): ApiSession {
  return {
    api: createApiClient({ baseUrl: BASE_URL, timeZone: 'Asia/Kolkata', cookies }),
    cookies,
  };
}

/** A caller of the API that nobody is signed in to yet: a visitor. */
export function visitorSession(): ApiSession {
  return sessionWith(new CookieJar());
}

/** Signs in through the API. This ends any other session of that user. */
export async function signedInSession(credentials: Credentials): Promise<ApiSession> {
  const session = visitorSession();
  await signIn(session.api, credentials);
  return session;
}

/** Who the session belongs to, as the backend says it now. Fails when the session has ended. */
export function userOf(session: ApiSession): Promise<SessionInfo> {
  return getSession(session.api);
}

/** Gives the browser the session the API client has, in place of signing in through the form. */
export async function giveSessionTo(context: BrowserContext, session: ApiSession): Promise<void> {
  const apiHost = new URL(BASE_URL).hostname;
  await context.addCookies(
    session.cookies.entries().map(([name, value]) => ({
      name,
      value,
      domain: apiHost,
      path: '/',
      httpOnly: name !== CSRF_COOKIE,
      secure: false,
      sameSite: 'Lax' as const,
    })),
  );
}

function fileOf(name: string): string {
  return path.join(RUN_FOLDER, `${name}.json`);
}

/**
 * Keeps a session for the workers of this run. A user every worker needs (the seeded
 * administrator) is signed in once, before the workers start: each of them signing in would end
 * the session of the one before.
 */
export function keepSession(name: string, session: ApiSession): void {
  fs.mkdirSync(RUN_FOLDER, { recursive: true });
  const cookies: StoredCookies = Object.fromEntries(session.cookies.entries());
  fs.writeFileSync(fileOf(name), JSON.stringify(cookies));
}

/** The session `keepSession` kept under that name. */
export function keptSession(name: string): ApiSession {
  const file = fileOf(name);
  if (!fs.existsSync(file)) {
    throw new Error(
      `No session "${name}" was kept for this run (${file}): did the global setup run?`,
    );
  }
  const stored = JSON.parse(fs.readFileSync(file, 'utf8')) as StoredCookies;
  const cookies = new CookieJar();
  for (const [cookie, value] of Object.entries(stored)) cookies.set(cookie, value);
  return sessionWith(cookies);
}
