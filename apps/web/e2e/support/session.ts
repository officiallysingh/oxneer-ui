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
import { BASE_URL, seedAdmin } from '@oxneer/api/testing';
import { BACKEND_HOME } from './backend-home';

/** The one cookie a page's script reads; every other cookie of a session is hidden from it. */
const CSRF_COOKIE = 'XSRF-TOKEN';

/**
 * The folder of `scripts/backend.mjs`, which git ignores: the sessions the runs share are kept
 * there. Every lane uses the folder of the main checkout, so all of them share one.
 */
const RUN_FOLDER = path.join(BACKEND_HOME, 'e2e');

/** The name the session of the seeded administrator is kept under. */
const SEEDED_ADMINISTRATOR = 'seeded-administrator';

/** A run that was ended while it signed in leaves its lock behind; a sign-in takes a second. */
const LOCK_IS_LEFT_BEHIND_AFTER_MS = 30_000;
const LOOK_AT_THE_LOCK_AGAIN_AFTER_MS = 100;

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
 * The session of the administrator the backend seeds (`superadmin`): one, shared by every worker
 * of every run on this machine, the runs of the other lanes and the demo seed included.
 *
 * The backend allows a user one session, so whoever signs this user in ends the session everybody
 * else works with. The session is therefore kept in a file, and taken from it for as long as the
 * backend still knows it. Only when it has ended (a restart of the backend, a person or a live
 * test that signed in as this user) is the user signed in anew, by one caller at a time. So
 * nobody signs this user out either.
 */
export function seededAdministratorSession(): Promise<ApiSession> {
  return oneAtATime(SEEDED_ADMINISTRATOR, async () => {
    const kept = keptSession(SEEDED_ADMINISTRATOR);
    if (kept && (await isStillSignedIn(kept))) return kept;

    const session = await signedInSession(seedAdmin());
    keepSession(SEEDED_ADMINISTRATOR, session);
    return session;
  });
}

async function isStillSignedIn(session: ApiSession): Promise<boolean> {
  try {
    await userOf(session);
    return true;
  } catch {
    // Ended, or no answer at all: the sign-in that follows says which.
    return false;
  }
}

function keepSession(name: string, session: ApiSession): void {
  const cookies: StoredCookies = Object.fromEntries(session.cookies.entries());
  fs.writeFileSync(fileOf(name), JSON.stringify(cookies));
}

function keptSession(name: string): ApiSession | null {
  const file = fileOf(name);
  if (!fs.existsSync(file)) return null;
  const stored = JSON.parse(fs.readFileSync(file, 'utf8')) as StoredCookies;
  const cookies = new CookieJar();
  for (const [cookie, value] of Object.entries(stored)) cookies.set(cookie, value);
  return sessionWith(cookies);
}

/**
 * Runs the action while no other process on this machine runs it: the workers of a run and the
 * runs of the other lanes are processes of their own. The lock is a file only one of them can make.
 */
async function oneAtATime<T>(name: string, action: () => Promise<T>): Promise<T> {
  fs.mkdirSync(RUN_FOLDER, { recursive: true });
  const lock = path.join(RUN_FOLDER, `${name}.lock`);
  while (!takeLock(lock)) {
    await new Promise((resolve) => setTimeout(resolve, LOOK_AT_THE_LOCK_AGAIN_AFTER_MS));
  }
  try {
    return await action();
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

function takeLock(lock: string): boolean {
  try {
    fs.closeSync(fs.openSync(lock, 'wx'));
    return true;
  } catch (problem) {
    if ((problem as NodeJS.ErrnoException).code !== 'EEXIST') throw problem;
    if (wasLeftBehind(lock)) fs.rmSync(lock, { force: true });
    return false;
  }
}

function wasLeftBehind(lock: string): boolean {
  try {
    return Date.now() - fs.statSync(lock).mtimeMs > LOCK_IS_LEFT_BEHIND_AFTER_MS;
  } catch {
    // Its holder took it away in this moment.
    return false;
  }
}
