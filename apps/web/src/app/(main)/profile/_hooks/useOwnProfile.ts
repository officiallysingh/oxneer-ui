'use client';

import type { SessionInfo } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { signInUrl } from '@/lib/routes';
import { sessionQueries } from '@/queries/session';

export const PROFILE_PATH = '/profile';

export interface OwnProfile {
  /** The person as the backend holds them now. Null until that is read. */
  user: SessionInfo | null;
  /** Why the read failed, when it did. */
  problem: unknown;
  retry: () => void;
}

/**
 * The signed-in person, read again when the page opens: a form must not start from a copy that
 * was read some time ago. Nobody signed in is sent to the sign-in page, and comes back here.
 */
export function useOwnProfile(): OwnProfile {
  const router = useRouter();
  const session = useQuery({ ...sessionQueries.me(), refetchOnMount: 'always' });
  const isRead = session.isFetchedAfterMount && session.isSuccess;
  const nobodyIsSignedIn = isRead && session.data === null;

  useEffect(() => {
    if (nobodyIsSignedIn) router.replace(signInUrl(PROFILE_PATH));
  }, [nobodyIsSignedIn, router]);

  return {
    user: isRead ? session.data : null,
    problem: session.isError ? session.error : null,
    retry: () => void session.refetch(),
  };
}
