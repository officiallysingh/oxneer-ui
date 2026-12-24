'use client';

import {
  sendSignInCode,
  signInWithCode,
  type CodeCredentials,
  type SessionInfo,
} from '@oxneer/api';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { isAskedTooSoon } from '@/components/auth/code-problems';
import { useResendWait } from '@/components/auth/useResendWait';
import { api } from '@/lib/api';
import { afterSignInPath } from '@/lib/routes';

import { useSignedInUser } from './useSignedInUser';

/**
 * Where a person goes after a sign-in with a code. Never to the password change: the backend
 * holds only a session that was opened with the mailed password, and the account's
 * `promptChangePassword` is true for both (BF-10-03).
 */
function afterCodeSignInPath(user: SessionInfo, callbackUrl: string | null): string {
  return afterSignInPath({ ...user, promptChangePassword: false }, callbackUrl);
}

/** Signing in with a one-time code: asking for the code, and signing in with it. */
export function useCodeSignIn(callbackUrl: string | null) {
  const router = useRouter();
  const { readSignedInUser, leaveForVerification } = useSignedInUser(callbackUrl);
  const resendWait = useResendWait();

  const sendCode = useMutation({
    mutationFn: (loginName: string) => sendSignInCode(api, loginName),
    onSuccess: resendWait.start,
    // The last code is less than a minute old: the next one has to wait as well.
    onError: (error) => {
      if (isAskedTooSoon(error)) resendWait.start();
    },
  });

  const signIn = useMutation({
    mutationFn: async (credentials: CodeCredentials) => {
      await signInWithCode(api, credentials);
      return readSignedInUser();
    },
    onSuccess: (user) => router.replace(afterCodeSignInPath(user, callbackUrl)),
    onError: (error, credentials) => leaveForVerification(error, credentials.username),
  });

  return { sendCode, signIn, resendSecondsLeft: resendWait.secondsLeft };
}

export type CodeSignIn = ReturnType<typeof useCodeSignIn>;
