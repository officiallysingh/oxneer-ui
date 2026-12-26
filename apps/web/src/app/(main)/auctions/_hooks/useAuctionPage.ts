'use client';

import { useEffect, useRef, useState } from 'react';
import type { Auction, AuctionStatusName, OwnParticipant } from '@oxneer/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useNow } from '@/hooks/useNow';
import { useSession } from '@/hooks/useSession';
import { isFinalStatus, statusNameOf } from '@/lib/auction/status';
import { P } from '@/lib/permissions';
import { POLL } from '@/lib/polling';

import { checklistOf, type Checklist } from '../_lib/step-checklist';
import {
  endingOf,
  statedEndingOf,
  viewerStateOf,
  type Ending,
  type Viewer,
  type ViewerState,
} from '../_lib/viewer-state';
import { isAuctionGone, publicAuctionQueries, type Reader } from './publicAuctionQueries';
import { useReader } from './useReader';

/** What the auction page shows: one of these, never two. */
export type AuctionPage =
  /** The first answers are on their way. */
  | { kind: 'LOADING' }
  /**
   * The backend does not show this auction to this person. `wasShown`: it did a moment ago, so
   * the auction ended under the screen (or the person's invitation to it did). `ending`: how
   * their invitation or participation ended, where their own record says so. `hasNoRecord`:
   * their record was read, and they have none in this auction.
   */
  | {
      kind: 'GONE';
      wasShown: boolean;
      isSignedIn: boolean;
      ending: Ending | null;
      hasNoRecord: boolean;
    }
  /** Nothing could be read. */
  | { kind: 'PROBLEM'; problem: unknown; readAgain: () => void }
  | {
      kind: 'SHOWN';
      auction: Auction;
      /** The person's own record in the auction; none for a visitor and for a stranger to it. */
      record: OwnParticipant | null;
      viewer: Viewer;
      state: ViewerState;
      /** Every step of the auction with what it is to this person, at this moment. */
      checklist: Checklist;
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
  const status = auctionRead.data ? statusNameOf(auctionRead.data.status) : undefined;
  const isGone = isAuctionGone(auctionRead.error);
  // An account that may not take part is refused its record: it has none to ask for.
  const hasRecordToRead = isKnown && viewer.mayTakePart;
  const ownRecord = publicAuctionQueries.ownRecord(auctionId, reader);
  const recordRead = useQuery({
    ...ownRecord,
    enabled: hasRecordToRead,
    // Nothing changes a record once its auction has ended for good, or is not shown any more.
    refetchInterval:
      isGone || (status && isFinalStatus(status)) ? false : ownRecord.refetchInterval,
    refetchOnWindowFocus: !isGone,
  });
  const wasShown = auctionRead.data !== undefined;
  const waitsForWhyItWent = useRecordReadAgainOnceTheAuctionIsGone(
    hasRecordToRead && isGone && wasShown,
    auctionId,
    reader,
  );
  useRecordReadAgainWhenStatusMoves(status, auctionId, reader);
  useRecordReadOnceTheAuctionNamesThePerson(
    hasRecordToRead && recordRead.data === null && Boolean(auctionRead.data?.myInvitation),
    auctionId,
    reader,
  );
  // The clock is asked whether a live auction's entry has closed, and whether a step's deadline has passed.
  const now = useNow(POLL.clock).getTime();

  const auction = auctionRead.data;
  if (isGone) {
    // The record says why, so the page waits for it: for its first read, and for the read after
    // an auction went under the screen. A first read that failed is not waited for.
    const waitsForTheFirstRead =
      hasRecordToRead && recordRead.data === undefined && !recordRead.isError;
    const record = recordRead.data ?? null;
    // A record read before the auction went says why only where it calls the invitation over:
    // "invited" then is the word from before, and what happened since is still being read.
    const waitsForTheReason = waitsForWhyItWent && statedEndingOf(record) === null;
    if (waitsForTheFirstRead || waitsForTheReason) return { kind: 'LOADING' };
    // A record that could not be read again may be from before: only its own word still counts.
    const ending = recordRead.isError ? statedEndingOf(record) : endingOf(record);
    return {
      kind: 'GONE',
      wasShown,
      isSignedIn: viewer.isSignedIn,
      ending,
      hasNoRecord: hasRecordToRead && recordRead.data === null && !recordRead.isError,
    };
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
    checklist: checklistOf(auction, record, now),
    isStale: auctionRead.isError || (hasRecordToRead && recordRead.isError),
  };
}

/**
 * An award gives the winner steps to do, and an ending closes them: the record says so, and it is
 * otherwise read only twice a minute. So it is read again when the auction's status moves under
 * the page. Not at the first read, where both are fresh.
 */
function useRecordReadAgainWhenStatusMoves(
  status: AuctionStatusName | undefined,
  auctionId: string,
  reader: Reader,
): void {
  const queryClient = useQueryClient();
  const statusBefore = useRef(status);

  useEffect(() => {
    const hasMoved = statusBefore.current !== undefined && statusBefore.current !== status;
    statusBefore.current = status;
    if (!hasMoved) return;
    // A record nobody may ask for is not enabled, and stays unread.
    const { queryKey } = publicAuctionQueries.ownRecord(auctionId, reader);
    void queryClient.invalidateQueries({ queryKey });
  }, [status, auctionId, reader, queryClient]);
}

/**
 * A private auction is no longer shown to someone whose invitation to it ended: declined,
 * cancelled, expired or revoked. The auction then goes under the page without a word, and the
 * record, read once more, says which of them it was. A record read before the auction went says
 * nothing of why it went, so this answers whether the page still waits for that one read.
 *
 * The read is asked for once each time the auction goes, and is over when it has answered or
 * failed: a later refusal of the same auction asks for nothing more.
 */
function useRecordReadAgainOnceTheAuctionIsGone(
  hasGoneUnderThePage: boolean,
  auctionId: string,
  reader: Reader,
): boolean {
  const queryClient = useQueryClient();
  const [wasReadAgain, setWasReadAgain] = useState(false);
  // An auction that is shown again starts over: the next time it goes, the record is read anew.
  if (!hasGoneUnderThePage && wasReadAgain) setWasReadAgain(false);

  useEffect(() => {
    if (!hasGoneUnderThePage) return;
    let isStillAsked = true;
    const { queryKey } = publicAuctionQueries.ownRecord(auctionId, reader);
    void queryClient.invalidateQueries({ queryKey }).finally(() => {
      if (isStillAsked) setWasReadAgain(true);
    });
    return () => {
      isStillAsked = false;
    };
  }, [hasGoneUnderThePage, auctionId, reader, queryClient]);

  return hasGoneUnderThePage && !wasReadAgain;
}

/**
 * No record is not read again by itself: most people who look at an auction never have one. A
 * person can come to one under the page all the same (they join in another tab, the auctioneer
 * adds them), and the auction, which is read again, then names their invitation. That is when
 * the record is read.
 */
function useRecordReadOnceTheAuctionNamesThePerson(
  isNamedWithoutRecord: boolean,
  auctionId: string,
  reader: Reader,
): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isNamedWithoutRecord) return;
    const { queryKey } = publicAuctionQueries.ownRecord(auctionId, reader);
    void queryClient.invalidateQueries({ queryKey });
  }, [isNamedWithoutRecord, auctionId, reader, queryClient]);
}
