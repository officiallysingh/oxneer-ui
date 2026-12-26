/**
 * The one error of the API layer. Every call that fails throws an `ApiProblem`: the backend's
 * Problem (RFC 9457) when it answered one, and a problem of our own when it could not be reached
 * or answered something else.
 *
 * A screen matches on `code` and shows `detail`. It never parses `detail`: the backend may reword it.
 */
import type { ProblemDetails } from './types';

/**
 * The codes the UI acts on. Any other code is still a string: its `detail` is shown and nothing
 * else happens. A track adds a code here when a screen starts to act on it.
 */
export const PROBLEM_CODES = [
  // The session
  'unauthorized', // the session ended: signed in elsewhere, or the account was changed
  'insufficient-authentication-exception', // not signed in
  'password-change-required-exception',
  'authorization-denied-exception', // the permission is missing
  'csrf-token-invalid',
  // Signing in
  'bad-credentials-exception',
  'email-id-not-verified-exception',
  'invalid-verification-code',
  // A change
  'method-argument-not-valid-exception', // carries the violations
  'validation-exception', // carries the violations of a definition's values, each at its property
  'resource-changed', // the If-Match version is no longer the record's
  'invalid-if-match-header',
  'conflict', // a duplicate
  'concurrency-failure-exception',
  'optimistic-locking-failure-exception',
  // Files
  'blob-max-size-exceeded', // larger than its type allows
  'blob-media-type-not-allowed', // the content is no accepted type
  'blob-not-found', // no such file at this address (any more)
  // Publishing an auction
  'auction-setup-incomplete', // the setup summary names what is missing
  'auction-publish-needs-entry-close', // "until when can people enter?" has to be answered
  'entry-close-not-for-mechanism', // this kind of auction is not asked that
  'entry-close-not-with-step-deadline', // a step's deadline already says it
  'entry-close-lead-exceeds-schedule', // the time before the close is longer than the auction
  'auction-publish-not-allowed', // not in a status to publish from
  'auction-not-found',
  // Definitions
  'managed-type-revision-not-found', // the definition has no such revision
  // Places
  'city-not-found', // no city is known for the PIN code
  // Not from the backend
  'network-error',
  'not-a-problem',
] as const;

export type ProblemCode = (typeof PROBLEM_CODES)[number];

/** One broken field of a request, to show beside that field. */
export interface FieldViolation {
  /** The property's path in the request (`unit.openingPrice`), or null when the backend names none. */
  field: string | null;
  message: string;
}

type Violation = NonNullable<ProblemDetails['violations']>[number];

// BF-00-08: a violation names its field only inside this sentence. This is the one place that reads it.
const FIELD_SENTENCE = /^Invalid value for property (\S+)$/;

// BF-00-30: a value of a definition (a listing's catalogue, a form's answers) names its property
// only at the end of its code: `company.name` of `metadata.property.violation.company.name`.
const PROPERTY_VIOLATION = 'metadata.property.violation.';

/**
 * The field a violation is about: `unit.openingPrice` of "Invalid value for property
 * unit.openingPrice"; for a value of a definition the property's path among the values
 * (`company.name`, `brands[1]`).
 */
export function fieldOf(violation: Violation): string | null {
  if (violation.code?.startsWith(PROPERTY_VIOLATION)) {
    return violation.code.slice(PROPERTY_VIOLATION.length) || null;
  }
  return FIELD_SENTENCE.exec(violation.details ?? '')?.[1] ?? null;
}

interface ProblemFields {
  status: number;
  code: string;
  title: string;
  detail: string;
  violations?: FieldViolation[];
}

export class ApiProblem extends Error {
  /** The HTTP status, or 0 when no answer came. */
  readonly status: number;
  /** The error's key, e.g. `resource-changed`. */
  readonly code: string;
  readonly title: string;
  /** The backend's sentence for a person. */
  readonly detail: string;
  readonly violations: FieldViolation[];

  constructor({ status, code, title, detail, violations = [] }: ProblemFields) {
    super(detail);
    this.name = 'ApiProblem';
    this.status = status;
    this.code = code;
    this.title = title;
    this.detail = detail;
    this.violations = violations;
  }

  /** Whether this is one of the named problems: `problem.is('resource-changed')`. */
  is(...codes: ProblemCode[]): boolean {
    return codes.some((code) => code === this.code);
  }
}

export function isApiProblem(error: unknown): error is ApiProblem {
  return error instanceof ApiProblem;
}

/** The problem for an answer that is not a success, from its status and its parsed body. */
export function problemOfAnswer(status: number, body: unknown): ApiProblem {
  if (!isProblemDetails(body)) {
    return new ApiProblem({
      status,
      code: 'not-a-problem',
      title: 'Unexpected answer',
      detail: `The server answered ${status} without saying why. Try again in a moment.`,
    });
  }
  return new ApiProblem({
    status,
    code: body.code,
    title: body.title,
    detail: body.detail ?? body.title,
    violations: (body.violations ?? []).map((violation) => ({
      field: fieldOf(violation),
      message: violation.message ?? '',
    })),
  });
}

/** The problem for a call that got no answer at all. */
export function problemOfNoAnswer(): ApiProblem {
  return new ApiProblem({
    status: 0,
    code: 'network-error',
    title: 'No connection',
    detail: 'The server could not be reached. Check your connection and try again.',
  });
}

function isProblemDetails(body: unknown): body is ProblemDetails {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Partial<ProblemDetails>;
  return typeof candidate.code === 'string' && typeof candidate.title === 'string';
}
