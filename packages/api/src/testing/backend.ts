/**
 * What a test on the running backend needs to reach it: its address and the seeded administrator.
 * The live tests of this package and the end-to-end tests of the web app both start here.
 */
import fs from 'node:fs';
import path from 'node:path';

import { createApiClient } from '../client';
import { CookieJar } from '../cookies';
import type { Credentials } from '../session';

export const BASE_URL = process.env.OXNEER_API_URL ?? 'http://localhost:8090';

const WORKSPACE = path.join(__dirname, '..', '..', '..', '..', '..');
const BACKEND_GUIDE = path.join(WORKSPACE, 'oxneer', '.claude', 'CLAUDE.md');

/**
 * The administrator the backend seeds. Its development password is not kept in this repo: it is
 * taken from OXNEER_ADMIN_PASSWORD, or read from the backend's own guide beside this repo.
 */
export function seedAdmin(): Credentials {
  const username = process.env.OXNEER_ADMIN_USERNAME ?? 'superadmin';
  const password = process.env.OXNEER_ADMIN_PASSWORD ?? passwordFromBackendGuide(username);
  return { username, password };
}

function passwordFromBackendGuide(username: string): string {
  const guide = fs.existsSync(BACKEND_GUIDE) ? fs.readFileSync(BACKEND_GUIDE, 'utf8') : '';
  const password = new RegExp(`\`${username}\` / \`([^\`]+)\``).exec(guide)?.[1];
  if (!password) {
    throw new Error(
      `No password for ${username}: set OXNEER_ADMIN_PASSWORD (it was not found in ${BACKEND_GUIDE}).`,
    );
  }
  return password;
}

/** A client with a cookie jar of its own, so with a session of its own. */
export function newSession(timeZone = 'Asia/Kolkata') {
  const cookies = new CookieJar();
  const api = createApiClient({ baseUrl: BASE_URL, timeZone, cookies });
  return { api, cookies };
}

/** A name no earlier run has used; the database is not reset between runs. */
export function uniqueName(prefix: string): string {
  const letters = Array.from({ length: 8 }, () =>
    String.fromCharCode(97 + Math.floor(Math.random() * 26)),
  ).join('');
  return `${prefix}.${letters}`;
}
