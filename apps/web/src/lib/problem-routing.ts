/**
 * The problems no screen handles itself. Whatever call they come from, the same thing happens:
 * the session ended, nobody is signed in, the password must be changed first, the permission is
 * missing, or two changes met at the same moment. The query client sends every failed read and
 * change through `routeProblem`.
 *
 * A call that expects one of these says so (`meta: { handles: [...] }`) and gets it as its own
 * error: the session read, for one, is how the app learns that nobody is signed in.
 */
import { isApiProblem, type ApiProblem, type ProblemCode } from '@oxneer/api';

/** What the app does about each routed problem. */
export interface ProblemRoutes {
  /** 401 `unauthorized`: signed in elsewhere, or the account was changed. `why` is the backend's sentence. */
  sessionEnded(why: string): void;
  /** 401 `insufficient-authentication-exception`. */
  notSignedIn(): void;
  /** 403 `password-change-required-exception`: a mailed password must be replaced first. */
  passwordChangeRequired(): void;
  /** 403 `authorization-denied-exception`. */
  accessDenied(): void;
  /** 409 `concurrency-failure-exception`, `optimistic-locking-failure-exception`. Never retried by itself. */
  changedAtTheSameMoment(): void;
}

type Route = (routes: ProblemRoutes, problem: ApiProblem) => void;

const ROUTE_OF_CODE: Partial<Record<ProblemCode, Route>> = {
  unauthorized: (routes, problem) => routes.sessionEnded(problem.detail),
  'insufficient-authentication-exception': (routes) => routes.notSignedIn(),
  'password-change-required-exception': (routes) => routes.passwordChangeRequired(),
  'authorization-denied-exception': (routes) => routes.accessDenied(),
  'concurrency-failure-exception': (routes) => routes.changedAtTheSameMoment(),
  'optimistic-locking-failure-exception': (routes) => routes.changedAtTheSameMoment(),
};

function routeOf(error: unknown): Route | undefined {
  if (!isApiProblem(error)) return undefined;
  return ROUTE_OF_CODE[error.code as ProblemCode];
}

/**
 * Whether the app takes care of this error. A screen's own error handling leaves such a problem
 * alone, so that it is not told to the person twice.
 */
export function isRoutedProblem(error: unknown): error is ApiProblem {
  return routeOf(error) !== undefined;
}

/**
 * Does what the app does about the error, if it is a routed problem and the call does not handle
 * that code itself. Answers whether it did.
 */
export function routeProblem(
  error: unknown,
  routes: ProblemRoutes,
  handledByTheCall: readonly ProblemCode[] = [],
): boolean {
  const route = routeOf(error);
  if (!route || !isApiProblem(error)) return false;
  if (error.is(...handledByTheCall)) return false;

  route(routes, error);
  return true;
}
