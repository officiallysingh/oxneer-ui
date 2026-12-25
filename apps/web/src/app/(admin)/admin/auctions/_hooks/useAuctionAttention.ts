'use client';

import { useMemo } from 'react';
import type { AuctionAttention } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { attentionByAuction, type AttentionByAuction } from '../_lib/auction-display';
import { auctionQueries } from './auctionQueries';

const NOTHING_WAITS: readonly AuctionAttention[] = [];

export interface AuctionsAttention {
  /** The auctions that wait, the longest overdue first. None while it is not read. */
  entries: readonly AuctionAttention[];
  /** The same by the auction's id, for the mark of a row. */
  byAuction: AttentionByAuction;
  /** Why the read failed. Then nothing is known to wait, which is not the same as nothing waiting. */
  problem: unknown;
  readAgain: () => void;
}

/** The auctions something should have happened to by now, or that wait for a decision. */
export function useAuctionAttention(): AuctionsAttention {
  const attention = useQuery(auctionQueries.attention());
  const entries = attention.data ?? NOTHING_WAITS;
  const byAuction = useMemo(() => attentionByAuction(entries), [entries]);

  return {
    entries,
    byAuction,
    problem: attention.data === undefined ? attention.error : null,
    readAgain: () => void attention.refetch(),
  };
}
