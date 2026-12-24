'use client';

import { signIn, type Credentials } from '@oxneer/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { verifyEmailUrl } from '@/components/auth/auth-routes';
import { isEmailNotVerified } from '@/components/auth/sign-in-refusal';
import { useSession } from '@/hooks/useSession';
import { api } from '@/lib/api';
import { forgetUser } from '@/lib/query-client';
import { afterSignInPath } from '@/lib/routes';

/** The browser took the sign-in but sends no session back: it does not keep the API's cookie. */
export class SessionNotKept extends Error {
  constructor() {
    super('You signed in, but this browser did not keep the session. Allow cookies and try again.');
    this.name = 'SessionNotKept';
  }
}

/**
 * Signs in with a password, reads who that is, and goes where they belong: the password change,
 * the page they came from (`callbackUrl`, a path of this site only), or their start page.
 * A right password for an account whose email is not verified leads to the verification screen,
 * which sends the person back here.
 */
export function useSignIn(callbackUrl: string | null) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { refresh } = useSession();

  return useMutation({
    mutationFn: async (credentials: Credentials) => {
      await signIn(api, credentials);
      // Whatever the cache holds was read for someone else, or for nobody.
      forgetUser(queryClient);
      const user = await refresh();
      if (!user) throw new SessionNotKept();
      return user;
    },
    onSuccess: (user) => router.replace(afterSignInPath(user, callbackUrl)),
    onError: (error, credentials) => {
      if (!isEmailNotVerified(error)) return;
      // Pushed, not replaced: "back" on the verification screen is the sign-in page.
      router.push(verifyEmailUrl({ loginName: credentials.username, callbackUrl }));
    },
  });
}
