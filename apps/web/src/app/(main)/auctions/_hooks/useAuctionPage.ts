'use client';

import type { Auction, OwnParticipant } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { useNow } from '@/hooks/useNow';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';
import { POLL } from '@/lib/polling';

import { viewerStateOf, type Viewer, type ViewerState } from '../_lib/viewer-state';
import { isAuctionGone, publicAuctionQueries } from './publicAuctionQueries';
import { useReader } from './useReader';

/** What the auction page shows: one of these, never two. */
export type AuctionPage =
  /** The first answers are on their way. */
  | { kind: 'LOADING' }
  /**
   * The backend does not show this auction to this person. `wasShown`: it did a moment ago, so
   * the auction ended under the screen (or the person's invitation to it did).
   */
  | { kind: 'GONE'; wasShown: boolean; isSignedIn: boolean }
  /** Nothing could be read. */
  | { kind: 'PROBLEM'; problem: unknown; readAgain: () => void }
  | {
      kind: 'SHOWN';
      auction: Auction;
      /** The person's own record in the auction; none for a visitor and for a stranger to it. */
      record: OwnParticipant | null;
      viewer: Viewer;
      state: ViewerState;
      /** A later read failed: what is shown is what was read last. */
      isStale: boolean;
    };

/**
 * One auction as the person who looks may see it, their own record in it, and what the auction
 * is to them. Both are read again while something can still change them, so the page follows a
 * start, a close and the auctioneer's work on the steps without a reload.
 */
export function useAuctionPage(auctionId: string): AuctionPage {
  const session = useSession();
  const { reader, isKnown } = useReader();
  const viewer: Viewer = {
    isSignedIn: session.isSignedIn,
    mayTakePart: session.isSignedIn && session.can(P.participation.takePart),
  };

  const auctionRead = useQuery({
    ...publicAuctionQueries.detail(auctionId, reader),
    enabled: isKnown,
  });
  // An account that may not take part is refused its record: it has none to ask for.
  const hasRecordToRead = isKnown && viewer.mayTakePart;
  const recordRead = useQuery({
    ...publicAuctionQueries.ownRecord(auctionId, reader),
    enabled: hasRecordToRead,
  });
  // Only whether a live auction's entry has closed is asked of the clock.
  const now = useNow(POLL.clock).getTime();

  const auction = auctionRead.data;
  if (isAuctionGone(auctionRead.error)) {
    return { kind: 'GONE', wasShown: auction !== undefined, isSignedIn: viewer.isSignedIn };
  }

  const readAgain = () => {
    void auctionRead.refetch();
    if (hasRecordToRead) void recordRead.refetch();
  };
  const recordIsMissing = hasRecordToRead && recordRead.data === undefined;
  if (!auction && auctionRead.error) {
    return { kind: 'PROBLEM', problem: auctionRead.error, readAgain };
  }
  if (recordIsMissing && recordRead.error) {
    return { kind: 'PROBLEM', problem: recordRead.error, readAgain };
  }
  if (!auction || recordIsMissing) return { kind: 'LOADING' };

  const record = recordRead.data ?? null;
  return {
    kind: 'SHOWN',
    auction,
    record,
    viewer,
    state: viewerStateOf(auction, record, viewer, now),
    isStale: auctionRead.isError || (hasRecordToRead && recordRead.isError),
  };
}
