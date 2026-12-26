/** What the public pages read about auctions. Every key starts with `visible-auctions`. */
import {
  filesOfAuction,
  getOwnParticipant,
  getOwnPaymentDue,
  getOwnStepForm,
  getVisibleAuction,
  isApiProblem,
  listFiles,
  listVisibleAuctions,
  type VisibleAuctionQuery,
} from '@oxneer/api';
import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { auctionListInterval, auctionViewInterval, POLL } from '@/lib/polling';

const FILES_STAY_FRESH_MS = 5 * 60_000;

/**
 * Who reads: the username of the person signed in, or null for a visitor. The backend answers
 * the same address differently for each (private auctions, `myInvitation`), so what one caller
 * read is never shown to the next: a sign-in or a sign-out on a public page reads anew.
 */
export type Reader = string | null;

/**
 * The backend's answer for an auction it does not show the caller: one that is not published, a
 * private one they hold no invitation to, and one that has ended without them. It says the same
 * for each (BF-40-03).
 */
export function isAuctionGone(problem: unknown): boolean {
  return isApiProblem(problem) && problem.is('auction-not-found');
}

/** Where the reader stands in the key of a list. */
const READER_IN_LIST_KEY = 2;

export const publicAuctionQueries = {
  /** Everything read about the auctions a caller may see: what joining or accepting invalidates. */
  all: ['visible-auctions'] as const,
  /**
   * One page of the auctions to browse. Jobs open and close an auction under the screen, so the
   * page is read again: every 30 seconds, every 5 while one of its auctions is live or about to
   * start. While another page or filter loads, the cards before stay on the screen, for the
   * same reader.
   */
  list: (query: VisibleAuctionQuery, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'list', reader, query] as const,
      queryFn: () => listVisibleAuctions(api, query),
      // Only this reader's own cards stand in: after a sign-out or sign-in the list before was
      // read as someone else, and may hold private auctions the next person must not see.
      placeholderData: (before, readBefore) =>
        readBefore?.queryKey[READER_IN_LIST_KEY] === reader ? before : undefined,
      refetchInterval: (read) => auctionListInterval(read.state.data, Date.now()),
    }),
  /**
   * One auction as the reader may see it. Jobs and other people move it under the screen, so it
   * is read again: every 3 seconds while it is live or about to start, every 30 before that and
   * while its result waits, not at all once it has ended, and not once the backend has stopped
   * showing it to this reader.
   */
  detail: (auctionId: string, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'detail', reader, auctionId] as const,
      queryFn: () => getVisibleAuction(api, auctionId),
      refetchInterval: (read) =>
        isAuctionGone(read.state.error) ? false : auctionViewInterval(read.state.data, Date.now()),
      // An auction that is not shown is not asked for again by itself, in no way: reading it
      // again would take the page that says so away for the time of the read.
      refetchOnWindowFocus: (read) => !isAuctionGone(read.state.error),
    }),
  /**
   * The reader's own record in an auction, or null while they have none. Only for someone signed
   * in who may take part: anyone else is refused. The auctioneer confirms and rejects steps
   * under the screen, so a record is read again every 30 seconds; no record is not. The page
   * stops it once the auction has ended for good (`useAuctionPage`).
   */
  ownRecord: (auctionId: string, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'own-record', reader, auctionId] as const,
      queryFn: () => getOwnParticipant(api, auctionId),
      refetchInterval: (read) => (read.state.data ? POLL.steps : false),
    }),
  /**
   * The files the auction shows: its own, its listings' and the document of its terms step.
   * Nothing changes them once the auction is published, so they are not read again under the
   * screen.
   */
  files: (auctionId: string, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'files', reader, auctionId] as const,
      queryFn: () => listFiles(api, filesOfAuction(auctionId)),
      staleTime: FILES_STAY_FRESH_MS,
    }),
  /**
   * The reader's answers to one of their form steps so far, with the form they belong to. Only
   * for someone who takes part. It is read whenever the step is opened, and again after every
   * send (the key starts as every other of the auction): the auctioneer may have filled the form
   * in their place meanwhile.
   */
  stepForm: (auctionId: string, stepId: string, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'step-form', reader, auctionId, stepId] as const,
      queryFn: () => getOwnStepForm(api, auctionId, stepId),
    }),
  /**
   * What one of the reader's payment steps asks them to pay now. Only for a step that is open
   * for them. It is read whenever the step is opened: the award takes the deposits counted
   * towards the price off the winner's payment, and a deadline passes.
   */
  paymentDue: (auctionId: string, stepId: string, reader: Reader) =>
    queryOptions({
      queryKey: ['visible-auctions', 'payment-due', reader, auctionId, stepId] as const,
      queryFn: () => getOwnPaymentDue(api, auctionId, stepId),
    }),
};
