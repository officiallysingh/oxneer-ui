/**
 * The seed of auctions: one in each of the ten statuses, brought there through the API of the
 * real backend and by its own clock, all at once.
 */
import { getAuction, nameOf } from '@oxneer/api';
import { expect, test } from './support/fixtures';
import { SEEDABLE_STATUSES } from './support/seed';

/** The task's limit for the ten together; alone the slowest takes about half a minute. */
const TEN_AT_ONCE_WITHIN_MS = 120_000;

test('an auction in each of the ten statuses is seeded at once, in under two minutes', async ({
  seed,
}) => {
  test.setTimeout(TEN_AT_ONCE_WITHIN_MS + 60_000);
  const auctioneer = await seed.auctioneer();
  const startedAt = Date.now();

  const auctions = await seed.auctionsToRead();

  expect(Date.now() - startedAt).toBeLessThan(TEN_AT_ONCE_WITHIN_MS);
  expect(Object.keys(auctions).sort()).toEqual([...SEEDABLE_STATUSES].sort());
  expect(new Set(Object.values(auctions).map((auction) => auction.id)).size).toBe(10);

  for (const status of SEEDABLE_STATUSES) {
    const { data: read } = await getAuction(auctioneer.session.api, auctions[status].id);
    expect(nameOf(read.status.type), `the auction seeded as ${status}`).toBe(status);
    expect(read.title).toBe(auctions[status].title);
  }
});

test('the ten are made once for a worker, and a test that changes one gets its own', async ({
  seed,
}) => {
  test.setTimeout(TEN_AT_ONCE_WITHIN_MS + 60_000);
  const [first, again] = await Promise.all([seed.auctionsToRead(), seed.auctionsToRead()]);
  const own = await seed.auction('PUBLISHED');

  expect(again.PUBLISHED.id).toBe(first.PUBLISHED.id);
  expect(own.id).not.toBe(first.PUBLISHED.id);
});
