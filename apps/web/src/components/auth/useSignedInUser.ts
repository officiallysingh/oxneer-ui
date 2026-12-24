'use client';

import type { SessionInfo } from '@oxneer/api';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { useSession } from '@/hooks/useSession';
import { forgetUser } from '@/lib/query-client';

import { verifyEmailUrl } from './auth-routes';
import { SessionNotKept } from './session-not-kept';
import { isEmailNotVerified } from './sign-in-refusal';

/**
 * What every way of signing in does once the backend took the proof, and when it refused an
 * unverified email. The sign-up uses it too: it signs the new person in.
 */
export function useSignedInUser(callbackUrl: string | null) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { refresh } = useSession();

  /** Reads who signed in. The call that opened the session has answered before this runs. */
  const readSignedInUser = useCallback(async (): Promise<SessionInfo> => {
    // Whatever the cache holds was read for someone else, or for nobody.
    forgetUser(queryClient);
    const user = await refresh();
    if (!user) throw new SessionNotKept();
    return user;
  }, [queryClient, refresh]);

  /**
   * The proof was right and the account's email is not verified: on to the verification screen,
   * which sends the person back here. Pushed, not replaced: "back" there is the sign-in page.
   */
  const leaveForVerification = useCallback(
    (error: unknown, loginName: string) => {
      if (isEmailNotVerified(error)) router.push(verifyEmailUrl({ loginName, callbackUrl }));
    },
    [router, callbackUrl],
  );

  return { readSignedInUser, leaveForVerification };
}
