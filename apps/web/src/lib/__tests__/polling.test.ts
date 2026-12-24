import type { Auction, Page } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';

import {
  auctionListInterval,
  auctionViewInterval,
  openOffersInterval,
  PAYMENT_POLLED_FOR,
  paymentInterval,
  POLL,
} from '../polling';

const SECOND = 1_000;

function recordedAuction(file: string): Auction {
  return recordedAnswer(file).body as Auction;
}

const live = recordedAuction('066-auction-LIVE.json');
const published = recordedAuction('063-auction-PUBLISHED.json');
const failed = recordedAuction('079-auction-FAILED.json');
/** Twelve auctions of every kind but LIVE. */
const mixedList = recordedAnswer('151-auctions-list-all.json').body as Page<Auction>;

function pageOf(...auctions: Auction[]): Page<Auction> {
  return { ...mixedList, content: auctions };
}

describe('the table', () => {
  test('holds the intervals of the backend’s guide', () => {
    expect(POLL).toEqual({
      adminList: 30 * SECOND,
      liveList: 5 * SECOND,
      auctionView: 30 * SECOND,
      liveView: 3 * SECOND,
      clock: 1 * SECOND,
      openOffers: 3 * SECOND,
      openOffersNearClose: 1 * SECOND,
      sealedOffers: 30 * SECOND,
      afterClose: 2.5 * SECOND,
      steps: 30 * SECOND,
      payment: 3 * SECOND,
    });
  });
});

describe('auctionListInterval', () => {
  const start = Date.parse(published.schedule?.startTime ?? '');
  const longBefore = start - 61 * SECOND;

  test('is the admin list’s before the first answer', () => {
    expect(auctionListInterval(undefined, longBefore)).toBe(POLL.adminList);
  });

  test('is the admin list’s for a list that can still change', () => {
    expect(auctionListInterval(mixedList, 0)).toBe(POLL.adminList);
  });

  test('is fast while one auction is live', () => {
    expect(auctionListInterval(pageOf(failed, live, published), longBefore)).toBe(POLL.liveList);
  });

  test('is slow for a published auction long before its start', () => {
    expect(auctionListInterval(pageOf(failed, published), longBefore)).toBe(POLL.adminList);
  });

  test('is fast in the last minute before a published auction starts, and until its status follows', () => {
    expect(auctionListInterval(pageOf(failed, published), start - 60 * SECOND)).toBe(POLL.liveList);
    expect(auctionListInterval(pageOf(failed, published), start + 5 * SECOND)).toBe(POLL.liveList);
  });

  test('stops once every auction is final', () => {
    expect(auctionListInterval(pageOf(failed, failed), start)).toBe(false);
  });

  test('goes on for an empty list, which may get its first auction', () => {
    expect(auctionListInterval(pageOf(), start)).toBe(POLL.adminList);
  });
});

describe('auctionViewInterval', () => {
  const start = Date.parse(published.schedule?.startTime ?? '');

  test('is slow before the auction is read', () => {
    expect(auctionViewInterval(undefined, start)).toBe(POLL.auctionView);
  });

  test('is fast for a live auction', () => {
    expect(auctionViewInterval(live, start)).toBe(POLL.liveView);
  });

  test('stops for a final status', () => {
    expect(auctionViewInterval(failed, start)).toBe(false);
  });

  test('is slow for a published auction long before its start', () => {
    expect(auctionViewInterval(published, start - 61 * SECOND)).toBe(POLL.auctionView);
  });

  test('is fast in the last minute before the start, and until the status follows', () => {
    expect(auctionViewInterval(published, start - 60 * SECOND)).toBe(POLL.liveView);
    expect(auctionViewInterval(published, start + 5 * SECOND)).toBe(POLL.liveView);
  });
});

describe('openOffersInterval', () => {
  const closesAt = '2026-12-20T10:00:00+05:30';
  const close = Date.parse(closesAt);

  test('is every 3 s while the close is more than a minute away', () => {
    expect(openOffersInterval(closesAt, close - 61 * SECOND)).toBe(POLL.openOffers);
  });

  test('is every second in the last minute', () => {
    expect(openOffersInterval(closesAt, close - 60 * SECOND)).toBe(POLL.openOffersNearClose);
    expect(openOffersInterval(closesAt, close - 1 * SECOND)).toBe(POLL.openOffersNearClose);
  });

  test('takes the close in milliseconds too', () => {
    expect(openOffersInterval(close, close - 5 * SECOND)).toBe(POLL.openOffersNearClose);
  });

  test('is every 3 s when the options name no close', () => {
    expect(openOffersInterval(null, close)).toBe(POLL.openOffers);
  });
});

describe('paymentInterval', () => {
  const since = '2026-12-20T10:00:00+05:30';
  const began = Date.parse(since);

  test('is every 3 s for two minutes', () => {
    expect(paymentInterval(since, began)).toBe(POLL.payment);
    expect(paymentInterval(since, began + PAYMENT_POLLED_FOR - 1)).toBe(POLL.payment);
  });

  test('then stops, for "Check now"', () => {
    expect(paymentInterval(since, began + PAYMENT_POLLED_FOR)).toBe(false);
  });
});
