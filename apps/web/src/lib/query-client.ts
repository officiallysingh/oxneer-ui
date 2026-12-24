/**
 * The app's server state (TanStack Query). One client for the whole app: it routes the problems
 * no screen handles, never repeats a call the backend answered, and holds the session's key.
 */
import { isApiProblem, type ProblemCode } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { routeProblem, type ProblemRoutes } from './problem-routing';
import { ROUTES, signInUrl } from './routes';

/** What a query or mutation may say about itself. */
interface CallMeta extends Record<string, unknown> {
  /** Routed problems this call wants as its own error (see lib/problem-routing.ts). */
  handles?: readonly ProblemCode[];
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: CallMeta;
    mutationMeta: CallMeta;
  }
}

/** The key of the session read (`GET /users/me/info`); everything about the session hangs under it. */
export const SESSION_KEY = ['session'] as const;

/** Where the sign-in page finds why the session ended. Kept for the tab only. */
const SIGN_IN_NOTICE = 'oxneer.sign-in-notice';

const UNANSWERED_READ_IS_REPEATED = 2;

/** A read that got no answer is tried again; one the backend answered never is, and no change ever. */
function retryUnanswered(failureCount: number, error: unknown): boolean {
  const gotNoAnswer = isApiProblem(error) && error.is('network-error');
  return gotNoAnswer && failureCount < UNANSWERED_READ_IS_REPEATED;
}

export function createQueryClient(routesFor: (client: QueryClient) => ProblemRoutes): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => routeProblem(error, routesFor(client), query.meta?.handles),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        routeProblem(error, routesFor(client), mutation.meta?.handles),
    }),
    defaultOptions: {
      queries: { retry: retryUnanswered },
      mutations: { retry: false },
    },
  });
  return client;
}

/** The sentence the sign-in page shows once, after a session ended. */
export function takeSignInNotice(): string | null {
  const notice = window.sessionStorage.getItem(SIGN_IN_NOTICE);
  window.sessionStorage.removeItem(SIGN_IN_NOTICE);
  return notice;
}

/** What the routed problems do in the browser. `navigate` replaces the page shown. */
export function browserProblemRoutes(
  client: QueryClient,
  navigate: (url: string) => void,
): ProblemRoutes {
  const toSignIn = () => {
    const here = window.location.pathname + window.location.search;
    navigate(signInUrl(here));
  };

  return {
    sessionEnded(why) {
      // What the cache holds was read for the user who is gone.
      client.clear();
      window.sessionStorage.setItem(SIGN_IN_NOTICE, why);
      toSignIn();
    },
    notSignedIn: toSignIn,
    passwordChangeRequired() {
      navigate(ROUTES.changePassword);
    },
    accessDenied() {
      toast.error('You don’t have permission for this', { id: 'access-denied' });
      // The permissions the screen was drawn with are no longer the user's.
      void client.invalidateQueries({ queryKey: SESSION_KEY });
    },
    changedAtTheSameMoment() {
      toast.error('Someone changed this at the same moment. Try again.', { id: 'same-moment' });
      void client.invalidateQueries();
    },
  };
}
