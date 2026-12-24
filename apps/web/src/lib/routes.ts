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

/**
 * Whether the text is a path of this site and nothing else. `//host` and `/\host` leave the site
 * in a browser, so a link in an email could send a person anywhere after signing in.
 */
export function isPathOfThisSite(text: string): boolean {
  return /^\/(?![/\\])/.test(text);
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
