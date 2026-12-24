'use client';

import type { EmailProof } from '@oxneer/api';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AuthNotice } from '@/components/auth/AuthNotice';
import { AuthPageLink } from '@/components/auth/AuthPage';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { OrDivider } from '@/components/auth/OrDivider';
import { ProveEmail } from '@/components/auth/ProveEmail';
import type { ProvenEmail, RegistrationValues } from '@/components/auth/registration-form';
import { SignUpDetailsForm } from '@/components/auth/SignUpDetailsForm';
import { TextAction } from '@/components/common/admin/TextAction';
import { useSession } from '@/hooks/useSession';
import { afterSignInPath, CALLBACK_PARAM, signInUrl } from '@/lib/routes';

/** What the person had typed when the proof of their email ran out. */
interface KeptSignUp {
  email: string;
  details: RegistrationValues;
}

/**
 * The sign-up: the person proves their email with a mailed code, then gives their details.
 * The proof holds for 15 minutes and one registration; when it has run out the email is proven
 * again and the details are still there.
 */
export function SignUp() {
  const router = useRouter();
  const callbackUrl = useSearchParams().get(CALLBACK_PARAM);
  const { user } = useSession();
  const [proof, setProof] = useState<ProvenEmail | null>(null);
  const [emailWithAccount, setEmailWithAccount] = useState<string | null>(null);
  const [kept, setKept] = useState<KeptSignUp | null>(null);

  // Whoever arrives signed in has an account. (After a registration the form itself moves on.)
  useEffect(() => {
    if (user && proof === null) router.replace(afterSignInPath(user, callbackUrl));
  }, [user, proof, callbackUrl, router]);

  function takeProof(email: string, { registrationTicket }: EmailProof) {
    // No ticket: the email belongs to an account.
    if (registrationTicket === null) return setEmailWithAccount(email);
    setProof({ email, registrationTicket });
  }

  function proveAgain(typed: RegistrationValues) {
    if (proof) setKept({ email: proof.email, details: typed });
    setProof(null);
  }

  if (emailWithAccount !== null) {
    return (
      <div className="space-y-4">
        <AuthNotice tone="info">
          This email already has an account.{' '}
          <AuthPageLink href={signInUrl(callbackUrl ?? undefined)}>Sign in</AuthPageLink>
        </AuthNotice>
        <p className="text-center">
          <TextAction tone="muted" onClick={() => setEmailWithAccount(null)}>
            Use another email
          </TextAction>
        </p>
      </div>
    );
  }

  if (proof !== null) {
    return (
      <SignUpDetailsForm
        proof={proof}
        initialValues={kept?.details}
        callbackUrl={callbackUrl}
        onProofExpired={proveAgain}
      />
    );
  }

  return (
    <div className="space-y-4">
      {kept && (
        <AuthNotice tone="error">Your email verification has expired. Verify it again.</AuthNotice>
      )}
      <ProveEmail
        initialEmail={kept?.email}
        missingEmailMessage="Enter your email, like name@example.com"
        onProven={takeProof}
      />
      <OrDivider />
      <GoogleSignInButton />
    </div>
  );
}
