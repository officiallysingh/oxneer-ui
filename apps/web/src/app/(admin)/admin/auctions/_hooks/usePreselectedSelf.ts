'use client';

import { useEffect, useRef } from 'react';
import { listAuctioneerCandidates, type Auctioneer } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/hooks/useSession';
import { api } from '@/lib/api';

import { AUCTIONEER_CANDIDATES_KEY } from './useAuctioneerCandidates';

/**
 * Names the signed-in user as the first auctioneer of a new auction, when they are among those
 * who can be named (setup.md, "The auctioneers"). Once: someone who removes themselves stays
 * removed. The superadmin is never a candidate and so starts with nobody named.
 */
export function usePreselectedSelf({
  enabled,
  auctioneers,
  onChange,
}: {
  enabled: boolean;
  auctioneers: Auctioneer[];
  onChange: (auctioneers: Auctioneer[]) => void;
}): void {
  const username = useSession().user?.username ?? '';
  const done = useRef(false);
  const { data: matches } = useQuery({
    queryKey: [...AUCTIONEER_CANDIDATES_KEY, [username]] as const,
    queryFn: () => listAuctioneerCandidates(api, [username]),
    enabled: enabled && username !== '',
  });

  useEffect(() => {
    if (!enabled || done.current || !matches) return;
    done.current = true;
    // The phrase is found in other people's names too: only the user of exactly this username.
    const self = matches.find((candidate) => candidate.username === username);
    if (self && auctioneers.length === 0) onChange([self]);
  }, [enabled, matches, username, auctioneers, onChange]);
}
