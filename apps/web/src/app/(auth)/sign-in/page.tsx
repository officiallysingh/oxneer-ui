import Link from 'next/link';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@oxneer/ui';
import { AUTH_ROUTES } from '@/components/auth/auth-routes';
import { AuthSidePanel } from '@/components/auth/AuthSidePanel';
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
    <div className="min-h-screen flex">
      <AuthSidePanel
        title="Welcome back to Oxneer"
        description="Sign in to manage auctions, complete workflows, and participate in live bidding."
      />

      <main className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-background">
        <div className="w-full max-w-md">
          <div className="text-center mb-8 lg:hidden">
            <Link href="/" className="inline-flex items-center mb-6">
              <BrandLogo className="h-9" />
            </Link>
          </div>

          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-1 text-center pb-4">
              <CardTitle className="text-2xl font-bold">Sign in to your account</CardTitle>
              <CardDescription>
                With your password, or a one-time code sent to your email
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* The form reads the page to come back to from the address. */}
              <Suspense fallback={<SignInFormSkeleton />}>
                <SignInForm />
              </Suspense>
              <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">{"Don't have an account? "}</span>
                <Link
                  href={AUTH_ROUTES.signUp}
                  className="font-medium text-primary hover:text-primary/90 transition-colors"
                >
                  Sign up
                </Link>
              </div>
            </CardContent>
          </Card>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            By continuing, you agree to use Oxneer in accordance with your organization&apos;s
            policies.
          </p>
        </div>
      </main>
    </div>
  );
}
