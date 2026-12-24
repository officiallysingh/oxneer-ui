/** The session: who is signed in, read from `GET /users/me/info`. */
import { getSession, isApiProblem, type SessionInfo } from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { SESSION_KEY } from '@/lib/query-client';

const MINUTE = 60_000;

/**
 * The signed-in user, or null when nobody is signed in. That 401 is an answer here, not a
 * failure: this read is how the app learns it. A session that ended (401 `unauthorized`) is
 * routed like on any other call: to the sign-in page, with the backend's reason.
 */
async function readSession(): Promise<SessionInfo | null> {
  try {
    return await getSession(api);
  } catch (error) {
    if (isApiProblem(error) && error.is('insufficient-authentication-exception')) return null;
    throw error;
  }
}

export const sessionQueries = {
  me: () =>
    queryOptions({
      queryKey: SESSION_KEY,
      queryFn: readSession,
      // Signing in and out write the session themselves, and the backend ends it with a 401 on
      // whatever call comes next. So it need not be read again on every screen.
      staleTime: MINUTE,
    }),
};
