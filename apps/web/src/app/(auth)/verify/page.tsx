import { Skeleton } from '@oxneer/ui';
import { Suspense } from 'react';

import { AuthPage, AuthPageLink } from '@/components/auth/AuthPage';
import { ROUTES } from '@/lib/routes';

import { VerifyEmail } from './_components/VerifyEmail';

/** Shaped like the first step: the email field and the button. */
function VerifyEmailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthPage
      panelTitle="One step before you sign in"
      panelDescription="An account signs in once its email is verified. It takes a code from your inbox."
      title="Verify your email"
      description="Your email is not verified yet. We send a code to it, and then you sign in."
      footer={
        <AuthPageLink lead="Verified already?" href={ROUTES.signIn}>
          Sign in
        </AuthPageLink>
      }
    >
      {/* The screen reads the email and the page to come back to from the address. */}
      <Suspense fallback={<VerifyEmailSkeleton />}>
        <VerifyEmail />
      </Suspense>
    </AuthPage>
  );
}
