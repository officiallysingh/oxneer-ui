import { Skeleton } from '@oxneer/ui';
import { Suspense } from 'react';

import { AUTH_ROUTES } from '@/components/auth/auth-routes';
import { AuthPage, AuthPageLink } from '@/components/auth/AuthPage';

import { SignInForm } from './_components/SignInForm';

/** Shaped like the form: two labelled fields and the button. */
function SignInFormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function SignInPage() {
  return (
    <AuthPage
      panelTitle="Welcome back to Oxneer"
      panelDescription="Sign in to manage auctions, complete workflows, and participate in live bidding."
      title="Sign in to your account"
      description="With your password, or a one-time code sent to your email"
      footer={
        <AuthPageLink lead="Don't have an account?" href={AUTH_ROUTES.signUp}>
          Sign up
        </AuthPageLink>
      }
    >
      {/* The form reads the page to come back to from the address. */}
      <Suspense fallback={<SignInFormSkeleton />}>
        <SignInForm />
      </Suspense>
    </AuthPage>
  );
}
