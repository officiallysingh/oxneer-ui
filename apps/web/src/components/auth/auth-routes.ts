/** The addresses of the screens around signing in, and how one hands the person to the next. */
import type { SessionInfo } from '@oxneer/api';

import { afterSignInPath, CALLBACK_PARAM, isPathOfThisSite } from '@/lib/routes';

import { emailOfLoginName } from './login-name';

export const AUTH_ROUTES = {
  signUp: '/signup',
  verifyEmail: '/verify',
  forgotPassword: '/forgot-password',
} as const;

/** The query parameter of the verification screen that names the email to verify. */
export const EMAIL_PARAM = 'email';

interface VerifyEmailHandover {
  /** What the person signed in with. Only an email is carried: the screen asks for it otherwise. */
  loginName: string;
  /** The page the sign-in was heading for, kept for the sign-in after the verification. */
  callbackUrl?: string | null;
}

/** The verification screen for someone whose sign-in was refused for an unverified email. */
export function verifyEmailUrl({ loginName, callbackUrl }: VerifyEmailHandover): string {
  const query = new URLSearchParams();
  const email = emailOfLoginName(loginName);
  if (email) query.set(EMAIL_PARAM, email);
  if (callbackUrl && isPathOfThisSite(callbackUrl)) query.set(CALLBACK_PARAM, callbackUrl);

  const text = query.toString();
  return text ? `${AUTH_ROUTES.verifyEmail}?${text}` : AUTH_ROUTES.verifyEmail;
}

/**
 * Where a person goes after a sign-in without the password: a one-time code, or Google. Never
 * to the password change: the backend holds only a session that was opened with the mailed
 * password, and the account's `promptChangePassword` is true for all of them (BF-10-03).
 */
export function afterSignInWithoutPasswordPath(
  user: SessionInfo,
  callbackUrl: string | null,
): string {
  return afterSignInPath({ ...user, promptChangePassword: false }, callbackUrl);
}
