/** What the public pages read about auctions. Every key starts with `visible-auctions`. */
import { listVisibleAuctions, type VisibleAuctionQuery } from '@oxneer/api';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { auctionListInterval } from '@/lib/polling';

/**
 * Who reads: the username of the person signed in, or null for a visitor. The backend answers
 * the same address differently for each (private auctions, `myInvitation`), so what one caller
 * read is never shown to the next: a sign-in or a sign-out on a public page reads anew.
 */
export type Reader = string | null;

export const publicAuctionQueries = {
  /** Everything read about the auctions a caller may see: what joining or accepting invalidates. */
  all: ['visible-auctions'] as const,
  /**
   * One page of the auctions to browse. Jobs open and close an auction under the screen, so the
   * page is read again: every 30 seconds, every 5 while one of its auctions is live or about to
   * start. While another page or filter loads, the cards before stay on the screen.
   */
  list: (query: VisibleAuctionQuery, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'list', reader, query] as const,
      queryFn: () => listVisibleAuctions(api, query),
      placeholderData: keepPreviousData,
      refetchInterval: (read) => auctionListInterval(read.state.data, Date.now()),
    }),
};
