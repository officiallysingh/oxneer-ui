'use client';

import { Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { afterSignInWithoutPasswordPath, AUTH_ROUTES } from '@/components/auth/auth-routes';
import { AuthNotice } from '@/components/auth/AuthNotice';
import { AuthPageLink } from '@/components/auth/AuthPage';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { SignUpDetailsForm } from '@/components/auth/SignUpDetailsForm';
import { useSession } from '@/hooks/useSession';
import { ROUTES } from '@/lib/routes';

import { useGooglePicture } from '../_hooks/useGooglePicture';
import { googleReturnOf, type GoogleReturn as Returned } from '../_lib/google-return';

type NewPerson = Extract<Returned, { kind: 'new-person' }>;

const DID_NOT_COMPLETE = 'Sign-in with Google did not complete. Try again.';

/** The screen the browser comes back to from Google: what the address says decides what it shows. */
export function GoogleReturn() {
  const query = useSearchParams();
  // Read once: the address is emptied below, and what it said must stay.
  const [returned] = useState(() => googleReturnOf(query));
  const carriesTicket = returned.kind === 'new-person';

  // The ticket registers this Google email once, for a quarter of an hour. It must not stay in
  // the browser's history, or go out as the referrer of the page's own requests.
  useEffect(() => {
    if (carriesTicket) window.history.replaceState(null, '', window.location.pathname);
  }, [carriesTicket]);

  switch (returned.kind) {
    case 'signed-in':
      return <SignedIn />;
    case 'new-person':
      return <NewPersonDetails person={returned} />;
    case 'email-to-verify':
      return <OnToVerification />;
    case 'refused':
      return <Refusal sentence={returned.sentence} />;
  }
}

function Waiting({ children }: { children: string }) {
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {children}
    </p>
  );
}

function Refusal({ sentence, children }: { sentence: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <AuthNotice tone="error">{sentence}</AuthNotice>
      {children}
      <p className="text-center text-sm">
        <AuthPageLink href={ROUTES.signIn}>Back to sign in</AuthPageLink>
      </p>
    </div>
  );
}

/** The Google email has an account: the session is open, and the person goes where they belong. */
function SignedIn() {
  const router = useRouter();
  const { user, isLoading } = useSession();

  useEffect(() => {
    if (user) router.replace(afterSignInWithoutPasswordPath(user, null));
  }, [user, router]);

  // The address says "signed in", the backend knows no session: the sign-in did not hold.
  if (!isLoading && !user) return <Refusal sentence={DID_NOT_COMPLETE} />;
  return <Waiting>Signing you in…</Waiting>;
}

/** No account has the Google email: the last step of the sign-up, without a code. */
function NewPersonDetails({ person }: { person: NewPerson }) {
  const picture = useGooglePicture(person.pictureUrl);
  const [hasExpired, setHasExpired] = useState(false);

  if (hasExpired) {
    return (
      <Refusal sentence="Your sign-up took longer than 15 minutes. Continue with Google again.">
        <GoogleSignInButton />
      </Refusal>
    );
  }

  return (
    <SignUpDetailsForm
      proof={person.proof}
      initialValues={{ firstName: person.firstName, lastName: person.lastName }}
      picture={picture}
      callbackUrl={null}
      onProofExpired={() => setHasExpired(true)}
    />
  );
}

/** The account's email is not verified on the platform: the verification screen asks for it. */
function OnToVerification() {
  const router = useRouter();

  useEffect(() => {
    router.replace(AUTH_ROUTES.verifyEmail);
  }, [router]);

  return <Waiting>One moment…</Waiting>;
}
