/** Signing in and out, and who is signed in. */
import type { Api } from './client';
import type { Schemas } from './types';
import { dataOf } from './versioned';

/** The signed-in user as `GET /users/me/info` answers: the profile, and the permissions by name. */
export type SessionInfo = Schemas['UserInfo'];
export type SignInAnswer = Schemas['SignInAnswer'];

export interface Credentials {
  username: string;
  password: string;
}

/**
 * Signs in with a password. A wrong one is the 401 `bad-credentials-exception`, an unverified
 * email the 401 `email-id-not-verified-exception`: the caller handles both.
 */
export async function signIn(api: Api, credentials: Credentials): Promise<SignInAnswer> {
  const answer = await api.POST('/login', {
    body: credentials,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    // Named outright: openapi-fetch picks the form encoding by a check that does not hold in every runtime.
    bodySerializer: (form) => new URLSearchParams(form).toString(),
  });
  return dataOf(answer);
}

export async function signOut(api: Api): Promise<void> {
  await api.POST('/logout');
}

export async function getSession(api: Api): Promise<SessionInfo> {
  return dataOf(await api.GET('/api/v1/users/me/info'));
}
