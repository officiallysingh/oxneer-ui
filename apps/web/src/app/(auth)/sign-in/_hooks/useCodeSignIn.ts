'use client';

import { sendSignInCode, signInWithCode, type CodeCredentials } from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { afterSignInWithoutPasswordPath } from '@/components/auth/auth-routes';
import { useCodeRequest } from '@/components/auth/useCodeRequest';
import { useSignedInUser } from '@/components/auth/useSignedInUser';
import { api } from '@/lib/api';

/** Signing in with a one-time code: asking for the code, and signing in with it. */
export function useCodeSignIn(callbackUrl: string | null) {
  const router = useRouter();
  const { readSignedInUser, leaveForVerification } = useSignedInUser(callbackUrl);
  const { sendCode, resendSecondsLeft } = useCodeRequest((loginName) =>
    sendSignInCode(api, loginName),
  );

  const signIn = useMutation({
    mutationFn: async (credentials: CodeCredentials) => {
      await signInWithCode(api, credentials);
      return readSignedInUser();
    },
    onSuccess: (user) => router.replace(afterSignInWithoutPasswordPath(user, callbackUrl)),
    onError: (error, credentials) => leaveForVerification(error, credentials.username),
  });

  return { sendCode, signIn, resendSecondsLeft };
}

export type CodeSignIn = ReturnType<typeof useCodeSignIn>;
