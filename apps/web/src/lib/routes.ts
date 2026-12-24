/** The app's own addresses that code navigates to. */
import type { SessionInfo } from '@oxneer/api';

import { canEnterAdmin, viewerOf } from './permissions';

export const ROUTES = {
  home: '/',
  signIn: '/sign-in',
  changePassword: '/change-password',
  admin: '/admin',
} as const;

/** The query parameter of the sign-in page that names the page to come back to. */
export const CALLBACK_PARAM = 'callbackUrl';

/** The sign-in page, with the page to come back to after signing in. */
export function signInUrl(returnTo?: string): string {
  if (!returnTo || !isPathOfThisSite(returnTo) || returnTo.startsWith(ROUTES.signIn)) {
    return ROUTES.signIn;
  }
  return `${ROUTES.signIn}?${CALLBACK_PARAM}=${encodeURIComponent(returnTo)}`;
}

/** Stands for this site when an address is resolved: only whether it stays here is asked. */
const THIS_SITE = 'https://this-site.invalid';
/** A tab, a line break or any other control character, and the backslash. */
const READ_DIFFERENTLY_BY_A_BROWSER = /[\u0000-\u001f\u007f\\]/;

/**
 * Whether the text is a path of this site and nothing else. A link in an email could otherwise
 * send a person anywhere after signing in. `//host` leaves the site, and so does what a browser
 * turns into it: it drops tabs and line breaks from an address and reads `\` as `/`, so
 * `/<tab>/host` and `/\host` are `//host` to it. No path of this app holds such a character,
 * so every address with one is refused, and the rest is resolved as a browser would.
 */
export function isPathOfThisSite(text: string): boolean {
  if (!text.startsWith('/') || READ_DIFFERENTLY_BY_A_BROWSER.test(text)) return false;
  try {
    return new URL(text, THIS_SITE).origin === THIS_SITE;
  } catch {
    // Not an address at all.
    return false;
  }
}

/**
 * Where a person goes once signed in: to the password change when a mailed password must be
 * replaced, else back to the page they came from, else to their start page.
 */
export function afterSignInPath(user: SessionInfo, callbackUrl: string | null): string {
  if (user.promptChangePassword) return ROUTES.changePassword;
  if (callbackUrl && isPathOfThisSite(callbackUrl)) return callbackUrl;
  return canEnterAdmin(viewerOf(user)) ? ROUTES.admin : ROUTES.home;
}
