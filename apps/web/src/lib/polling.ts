/**
 * How often the app reads again. The backend has no push channel, so a screen polls what it shows,
 * and only while that can change. Every interval of the backend's guide is in this one table
 * (UI-BACKEND-INTEGRATION.md, "Keeping data fresh"; offers.md, "Polling while live").
 *
 * A query's `refetchInterval` takes a value of the table or one of the functions below. TanStack
 * Query stops the timer in a hidden tab and reads again when the tab gets the focus.
 */
import { nameOf, type Auction, type Page } from '@oxneer/api';

import { isFinalStatus } from './auction/status';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

export const POLL = {
  /** A list in the admin area: other people change it. */
  adminList: 30 * SECOND,
  /** A list or dashboard that shows a LIVE auction. */
  liveList: 5 * SECOND,
  /** One auction that is not live: jobs and other people move its status. */
  auctionView: 30 * SECOND,
  /** One LIVE auction with open offers: the view, the monitor, a visitor's page. */
  liveView: 3 * SECOND,
  /** A clocked auction (first acceptance, last remaining): the price moves by the tick. */
  clock: 1 * SECOND,
  /** The caller's offer options in an open auction. */
  openOffers: 3 * SECOND,
  /** The same in the last minute before the close, which another offer may move. */
  openOffersNearClose: 1 * SECOND,
  /** A sealed auction: nothing shows until the close. */
  sealedOffers: 30 * SECOND,
  /** After the close, until the status leaves LIVE (about two seconds later). */
  afterClose: 2.5 * SECOND,
  /** A participant's steps: the auctioneer may confirm or reject one. */
  steps: 30 * SECOND,
  /** A payment that waits for the gateway. */
  payment: 3 * SECOND,
} as const;

/** How long before an instant a screen starts to read fast. */
const NEAR = 1 * MINUTE;
/** How long a payment is polled before the screen offers "Check now" instead. */
export const PAYMENT_POLLED_FOR = 2 * MINUTE;

/** An instant from the wire, or one already in milliseconds. */
type Instant = string | number;

function millisOf(instant: Instant): number {
  return typeof instant === 'number' ? instant : Date.parse(instant);
}

/**
 * A list of auctions: fast while one of them is live or about to start, not at all once every
 * one is final, and otherwise like any admin list. An empty page may get its first auction any
 * time.
 */
export function auctionListInterval(page: Page<Auction> | undefined, now: number): number | false {
  if (!page || page.content.length === 0) return POLL.adminList;

  const statuses = page.content.map((auction) => nameOf(auction.status.type));
  if (statuses.includes('LIVE')) return POLL.liveList;
  if (page.content.some((auction) => isAboutToStart(auction, now))) return POLL.liveList;
  if (statuses.every(isFinalStatus)) return false;
  return POLL.adminList;
}

/** Published and in its last minute before the start, or past it with the status still to follow. */
function isAboutToStart(auction: Auction, now: number): boolean {
  return nameOf(auction.status.type) === 'PUBLISHED' && startsSoon(auction, now);
}

/**
 * One auction's page: fast while it is live and in the last minute before its start, slowly
 * while a job or a person can still move it, not at all once its status is final.
 */
export function auctionViewInterval(auction: Auction | undefined, now: number): number | false {
  if (!auction) return POLL.auctionView;

  const status = nameOf(auction.status.type);
  if (isFinalStatus(status)) return false;
  if (status === 'LIVE') return POLL.liveView;
  if (isAboutToStart(auction, now)) return POLL.liveView;
  return POLL.auctionView;
}

function startsSoon(auction: Auction, now: number): boolean {
  const startTime = auction.schedule?.startTime;
  if (!startTime) return false;
  return millisOf(startTime) - now <= NEAR;
}

/** The offer options of an open auction: every 3 s, every second in the last minute before the close. */
export function openOffersInterval(closesAt: Instant | null | undefined, now: number): number {
  if (closesAt == null) return POLL.openOffers;
  return millisOf(closesAt) - now <= NEAR ? POLL.openOffersNearClose : POLL.openOffers;
}

/**
 * A payment that waits for the gateway: every 3 s for about two minutes from when the waiting
 * began, then not at all. The screen then shows "Payment is being processed" and "Check now".
 */
export function paymentInterval(waitingSince: Instant, now: number): number | false {
  return now - millisOf(waitingSince) < PAYMENT_POLLED_FOR ? POLL.payment : false;
}
