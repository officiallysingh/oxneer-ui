/** The app's own addresses that code navigates to. */
export const ROUTES = {
  signIn: '/sign-in',
  changePassword: '/change-password',
} as const;

const RETURN_TO = 'callbackUrl';

/** The sign-in page, with the page to come back to after signing in. */
export function signInUrl(returnTo?: string): string {
  if (!returnTo || !isPathOfThisSite(returnTo) || returnTo.startsWith(ROUTES.signIn)) {
    return ROUTES.signIn;
  }
  return `${ROUTES.signIn}?${RETURN_TO}=${encodeURIComponent(returnTo)}`;
}

/**
 * Whether the text is a path of this site and nothing else. `//host` and `/\host` leave the site
 * in a browser, so a link in an email could send a person anywhere after signing in.
 */
export function isPathOfThisSite(text: string): boolean {
  return /^\/(?![/\\])/.test(text);
}
