'use client';

import { isApiProblem, signOut, type SessionInfo } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { api } from '@/lib/api';
import { viewerOf, type Permission, type Viewer } from '@/lib/permissions';
import { isRoutedProblem } from '@/lib/problem-routing';
import { forgetUser } from '@/lib/query-client';
import { ROUTES } from '@/lib/routes';
import { sessionQueries } from '@/queries/session';

export interface Session {
  /** The first read is on its way: nothing is known yet. */
  isLoading: boolean;
  /** The session could not be read (no connection). Whether someone is signed in is not known. */
  isError: boolean;
  /** Who is signed in, or null. */
  user: SessionInfo | null;
  isSignedIn: boolean;
  /** What the user may do. Nobody signed in may do nothing. */
  viewer: Viewer;
  /** Whether the user holds the permission (or holds everything). */
  can: (permission: Permission) => boolean;
  /** Reads the session again, after a sign-in or a change of one's own account. */
  refresh: () => Promise<SessionInfo | null>;
}

/** Who is signed in. Every component reads the same query, so there is one call for all of them. */
export function useSession(): Session {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQueries.me());

  const refresh = useCallback(async () => {
    const options = sessionQueries.me();
    // A read begun before the change must not pass for the answer after it.
    await queryClient.cancelQueries({ queryKey: options.queryKey, exact: true });
    return queryClient.fetchQuery({ ...options, staleTime: 0 });
  }, [queryClient]);

  const user = session.data ?? null;
  const viewer = useMemo(() => viewerOf(user), [user]);
  return {
    isLoading: session.isPending,
    isError: session.isError && session.data === undefined,
    user,
    isSignedIn: user !== null,
    viewer,
    can: viewer.can,
    refresh,
  };
}

/** A session that is already gone is signed out as well. */
async function signOutOnce(): Promise<void> {
  try {
    await signOut(api);
  } catch (error) {
    const alreadyOut =
      isApiProblem(error) && error.is('unauthorized', 'insufficient-authentication-exception');
    if (!alreadyOut) throw error;
  }
}

/**
 * Signs out, forgets everything that was read for the user, and shows `then`: the sign-in page,
 * or the public page the person is on.
 */
export function useSignOut(then: string = ROUTES.signIn): {
  signOut: () => void;
  isSigningOut: boolean;
  /** The person signed out here and is on the way to `then`. A guard must not send them elsewhere. */
  hasSignedOut: boolean;
} {
  const queryClient = useQueryClient();
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: signOutOnce,
    meta: { handles: ['unauthorized', 'insufficient-authentication-exception'] },
    onSuccess: () => {
      forgetUser(queryClient);
      router.replace(then);
    },
    onError: (error) => {
      if (!isRoutedProblem(error)) toast.error('Sign-out failed. Try again.');
    },
  });

  return {
    signOut: () => mutation.mutate(),
    isSigningOut: mutation.isPending,
    hasSignedOut: mutation.isSuccess,
  };
}
