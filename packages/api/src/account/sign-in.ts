/** Signing in with a one-time code sent by email. The password sign-in is `signIn` of `session.ts`. */
import type { Api } from '../client';
import { dataOf } from '../versioned';

/** What `POST /login/otp` answers, as recorded from the backend. */
export interface CodeSignInAnswer {
  authenticationMode: 'OTP_LOGIN';
  authenticated: boolean;
  username: string;
  /**
   * The account's flag, not this session's state: a session opened with a code is never held to
   * the password change, whatever this says (BF-10-03).
   */
  promptChangePassword: boolean;
}

export interface CodeCredentials {
  /** The username or the email of the account. No code goes to a mobile number. */
  username: string;
  /** The six digits of the mail. */
  code: string;
}

interface FormAnswer {
  data?: unknown;
  response: Response;
}
type PostForm = (
  path: string,
  init: {
    body: Record<string, string>;
    headers: Record<string, string>;
    bodySerializer: (form: Record<string, string>) => string;
  },
) => Promise<FormAnswer>;

/**
 * Posts a form to one of the two calls the backend's document leaves out (BF-00-07). The client
 * is typed by that document, so these two paths are named here by hand until the overlay has
 * them; the client's own handling (the CSRF token, a refusal thrown as `ApiProblem`) applies.
 */
function postForm(api: Api, path: string, form: Record<string, string>): Promise<FormAnswer> {
  const post = api.POST as unknown as PostForm;
  return post(path, {
    body: form,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    bodySerializer: (fields) => new URLSearchParams(fields).toString(),
  });
}

/**
 * Asks for a sign-in code. The backend answers a known and an unknown login name alike, so the
 * answer tells nothing and none is given back. A mobile number is the 400
 * `code-by-sms-not-available`; a code asked for too soon or too often is a 429
 * (`otp-regeneration-too-early`, `otp-generation-limit-exhausted`, `otp-too-many-attempts`).
 */
export async function sendSignInCode(api: Api, loginName: string): Promise<void> {
  await postForm(api, '/otp/generate', { username: loginName });
}

/**
 * Signs in with the code. A wrong or used code is the 401 `invalid-otp`, an expired one the 401
 * `otp-expired`, the fifth wrong one the 429 `otp-too-many-attempts`; a right code for an account
 * that may not sign in is refused as a password is (`email-id-not-verified-exception`,
 * `disabled-exception`, `locked-exception`).
 */
export async function signInWithCode(
  api: Api,
  { username, code }: CodeCredentials,
): Promise<CodeSignInAnswer> {
  const answer = await postForm(api, '/login/otp', { username, otp: code });
  return dataOf(answer) as CodeSignInAnswer;
}
