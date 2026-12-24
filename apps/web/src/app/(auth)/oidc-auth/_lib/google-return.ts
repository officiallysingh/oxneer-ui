/**
 * What the address says when the browser comes back from Google. The backend redirects to
 * `/oidc-auth` with the outcome in the query (guide, "Signing in and the session").
 */
import type { ProvenEmail } from '@/components/auth/registration-form';

export type GoogleReturn =
  /** The Google email has an account, and the session is open. */
  | { kind: 'signed-in' }
  /** No account has that email. Google proved it: the ticket takes the place of the code. */
  | {
      kind: 'new-person';
      proof: ProvenEmail;
      firstName: string;
      lastName: string;
      pictureUrl: string | null;
    }
  /** The account's email is not verified on the platform. */
  | { kind: 'email-to-verify' }
  | { kind: 'refused'; sentence: string };

const DID_NOT_COMPLETE = 'Sign-in with Google did not complete. Try again.';

const SENTENCE_OF_ERROR: Record<string, string> = {
  'email-not-verified': 'Google has not verified this email address. Use another way to sign in.',
  'account-not-active': 'This account is not active. Contact your administrator.',
};

const ACCOUNT_EMAIL_NOT_VERIFIED = 'account-email-not-verified';

/** What is read from `URLSearchParams` and from Next's read-only form of it. */
interface Query {
  get(name: string): string | null;
}

export function googleReturnOf(query: Query): GoogleReturn {
  // A new person comes back with `authenticated=false` too: ask for them first.
  if (query.get('newUser') === 'true') return newPersonOf(query);
  if (query.get('authenticated') === 'true') return { kind: 'signed-in' };
  if (query.get('error') === ACCOUNT_EMAIL_NOT_VERIFIED) return { kind: 'email-to-verify' };

  const sentence = SENTENCE_OF_ERROR[query.get('error') ?? ''] ?? DID_NOT_COMPLETE;
  return { kind: 'refused', sentence };
}

function newPersonOf(query: Query): GoogleReturn {
  const email = query.get('emailId');
  const registrationTicket = query.get('registrationTicket');
  if (!email || !registrationTicket) return { kind: 'refused', sentence: DID_NOT_COMPLETE };

  return {
    kind: 'new-person',
    proof: { email, registrationTicket },
    firstName: query.get('firstName') ?? '',
    lastName: query.get('lastName') ?? '',
    pictureUrl: query.get('picture') || null,
  };
}
