'use client';

import type { EmailProof } from '@oxneer/api';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AUTH_ROUTES, EMAIL_PARAM } from '@/components/auth/auth-routes';
import { AuthNotice } from '@/components/auth/AuthNotice';
import { AuthPageLink } from '@/components/auth/AuthPage';
import { ProveEmail } from '@/components/auth/ProveEmail';
import { useSession } from '@/hooks/useSession';
import { endSessionHere } from '@/lib/query-client';
import { afterSignInPath, CALLBACK_PARAM, signInUrl } from '@/lib/routes';

/**
 * The screen for an account whose email is not verified: a sign-in was refused for it, so nobody
 * is signed in here. The person proves the email with a mailed code and signs in again.
 */
export function VerifyEmail() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const address = useSearchParams();
  const email = address.get(EMAIL_PARAM) ?? '';
  const callbackUrl = address.get(CALLBACK_PARAM);
  const { user } = useSession();
  /** An email that was proven and belongs to no account. */
  const [withoutAccount, setWithoutAccount] = useState<string | null>(null);

  // Whoever is signed in has a verified email: there is nothing to do here.
  useEffect(() => {
    if (user) router.replace(afterSignInPath(user, callbackUrl));
  }, [user, callbackUrl, router]);

  function leaveVerified(provenEmail: string, proof: EmailProof) {
    if (proof.registrationTicket !== null) {
      setWithoutAccount(provenEmail);
      return;
    }
    // Verifying signs nobody in. The sign-in page says what happened, once.
    endSessionHere(queryClient, 'Email verified. Sign in to continue.');
    router.replace(signInUrl(callbackUrl ?? undefined));
  }

  if (withoutAccount !== null) {
    return (
      <div className="space-y-4">
        <AuthNotice tone="info">
          <span className="font-medium break-all">{withoutAccount}</span> is verified, but no
          account uses it.
        </AuthNotice>
        <p className="text-center text-sm">
          <AuthPageLink lead="New here?" href={AUTH_ROUTES.signUp}>
            Sign up
          </AuthPageLink>
        </p>
      </div>
    );
  }

  return (
    <ProveEmail
      initialEmail={email}
      missingEmailMessage="Enter the email of your account"
      onProven={leaveVerified}
    />
  );
}
