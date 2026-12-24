'use client';

import { signIn, type Credentials } from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { api } from '@/lib/api';
import { afterSignInPath } from '@/lib/routes';

import { useSignedInUser } from '@/components/auth/useSignedInUser';

/**
 * Signs in with a password, reads who that is, and goes where they belong: the password change,
 * the page they came from (`callbackUrl`, a path of this site only), or their start page.
 * A right password for an account whose email is not verified leads to the verification screen.
 */
export function useSignIn(callbackUrl: string | null) {
  const router = useRouter();
  const { readSignedInUser, leaveForVerification } = useSignedInUser(callbackUrl);

  return useMutation({
    mutationFn: async (credentials: Credentials) => {
      await signIn(api, credentials);
      return readSignedInUser();
    },
    onSuccess: (user) => router.replace(afterSignInPath(user, callbackUrl)),
    onError: (error, credentials) => leaveForVerification(error, credentials.username),
  });
}

export type PasswordSignIn = ReturnType<typeof useSignIn>;
