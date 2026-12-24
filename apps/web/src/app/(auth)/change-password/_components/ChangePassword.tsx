'use client';

import { Skeleton } from '@oxneer/ui';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { ChangePasswordForm } from '@/components/auth/ChangePasswordForm';
import { useOwnPasswordChange } from '@/components/auth/useOwnPasswordChange';
import { TextAction } from '@/components/common/admin/TextAction';
import { useSession, useSignOut } from '@/hooks/useSession';
import { afterSignInPath, ROUTES } from '@/lib/routes';

const MAILED_PASSWORD = 'Password from the email';

/** Shaped like the form: two fields and the button. */
function ChangePasswordSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

/**
 * The screen of a person who signed in with a password that was sent by email: until they have
 * chosen their own, the platform lets them do nothing else. They change it, or they log out.
 */
export function ChangePassword() {
  const router = useRouter();
  const { user, isLoading } = useSession();
  const { signOut, isSigningOut, hasSignedOut } = useSignOut();
  const change = useOwnPasswordChange(MAILED_PASSWORD);
  // Both end the session and lead to the sign-in page themselves.
  const isLeaving = hasSignedOut || change.hasChanged;

  useEffect(() => {
    if (isLoading || isLeaving) return;
    if (!user) router.replace(ROUTES.signIn);
    // A password the person chose themselves is changed in the profile.
    else if (!user.promptChangePassword) router.replace(afterSignInPath(user, null));
  }, [isLoading, isLeaving, user, router]);

  const isHeld = user?.promptChangePassword === true;
  if (!isHeld && !isLeaving) return <ChangePasswordSkeleton />;

  return (
    <div className="space-y-4">
      <ChangePasswordForm
        change={change}
        currentPasswordLabel={MAILED_PASSWORD}
        id="change-password"
      />
      <p className="text-center text-sm text-muted-foreground">
        Not now?{' '}
        <TextAction onClick={signOut} disabled={isSigningOut || isLeaving}>
          Log out
        </TextAction>
      </p>
    </div>
  );
}
