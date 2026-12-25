'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { attentionByAuction, type AttentionByAuction } from '../_lib/auction-display';
import { auctionQueries } from './auctionQueries';

const NOTHING_WAITS: AttentionByAuction = new Map();

/**
 * What the platform says waits on an auction, by the auction's id, for the mark of its row.
 * While it is not read, and when the read fails, no row is marked by it.
 */
export function useAttentionByAuction(): AttentionByAuction {
  const { data } = useQuery(auctionQueries.attention());
  return useMemo(() => (data ? attentionByAuction(data) : NOTHING_WAITS), [data]);
}
