import { Skeleton } from '@oxneer/ui';
import { Suspense } from 'react';

import { AuthPage } from '@/components/auth/AuthPage';

import { GoogleReturn } from './_components/GoogleReturn';

function GoogleReturnSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

export default function GoogleReturnPage() {
  return (
    <AuthPage
      panelTitle="Welcome to Oxneer"
      panelDescription="Sign in with your Google account, or finish your sign-up with the details Google does not have."
      title="Continue with Google"
    >
      {/* The screen reads what Google's return says from the address. */}
      <Suspense fallback={<GoogleReturnSkeleton />}>
        <GoogleReturn />
      </Suspense>
    </AuthPage>
  );
}
