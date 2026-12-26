'use client';

import { useSession } from '@/hooks/useSession';

import type { Reader } from './publicAuctionQueries';

/**
 * Who the public pages read for: the person signed in, or nobody. Until the session is read that
 * is not known, and a read waits for it: made at once it would be made a second time a moment
 * later, for the person the session then names.
 */
export function useReader(): { reader: Reader; isKnown: boolean } {
  const session = useSession();
  return { reader: session.user?.username ?? null, isKnown: !session.isLoading };
}
