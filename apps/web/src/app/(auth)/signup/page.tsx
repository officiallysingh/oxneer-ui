import { Skeleton } from '@oxneer/ui';
import { Suspense } from 'react';

import { AuthPage, AuthPageLink } from '@/components/auth/AuthPage';
import { ROUTES } from '@/lib/routes';

import { SignUp } from './_components/SignUp';

/** Shaped like the first step: the email field, the button and the other way in. */
function SignUpSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function SignUpPage() {
  return (
    <AuthPage
      panelTitle="Join Oxneer auctions"
      panelDescription="Create an account to browse auctions, accept invitations, and complete participation workflows."
      title="Create your account"
      description="First your email, then your details"
      footer={
        <AuthPageLink lead="Already have an account?" href={ROUTES.signIn}>
          Sign in
        </AuthPageLink>
      }
    >
      {/* The screen reads the page to go on to from the address. */}
      <Suspense fallback={<SignUpSkeleton />}>
        <SignUp />
      </Suspense>
    </AuthPage>
  );
}
