/**
 * An auction that takes no more offers (K.3): what its page says to the people who took part,
 * and that the page follows the close by itself and then asks no more. The words of each of the
 * ten statuses are in `40-auction-page.spec.ts`; here an auction ends under the page.
 */
import { actionPanel, auctionPagePath } from './40-support';
import { expect, test } from './support/fixtures';

/** The poll of a participant's record (`POLL.steps`), and a little more. */
const LONGER_THAN_THE_SLOWEST_POLL_MS = 33_000;
/** The reads a status change itself brings are over well within this. */
const SETTLES_WITHIN_MS = 2_000;

test('a participant watches an auction to its end: the page follows, says why, and stops asking', async ({
  page,
  seed,
  browseAs,
}) => {
  test.setTimeout(150_000);
  const auction = await seed.auctionAboutToRun();
  // The seed's participants joined it and accepted its terms.
  const [participant] = await seed.participants();
  await browseAs(participant.session);
  const reads: { what: 'auction' | 'record'; at: number }[] = [];
  page.on('response', (answer) => {
    const path = new URL(answer.url()).pathname;
    if (path.endsWith(`${auction.id}/visible`)) reads.push({ what: 'auction', at: Date.now() });
    if (path.endsWith(`${auction.id}/participants/me`)) {
      reads.push({ what: 'record', at: Date.now() });
    }
  });
  const recordReads = () => reads.filter((read) => read.what === 'record').length;

  await page.goto(auctionPagePath(auction.id));
  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'READY');
  await expect(panel).toContainText('Starts in');
  const recordReadsBeforeTheStart = recordReads();

  // The backend's clock opens it; the page reads every three seconds near the start.
  await expect(panel).toHaveAttribute('data-state', 'LIVE', { timeout: 30_000 });
  await expect(panel.locator('[data-slot="auction-status-badge"]')).toHaveText('Live');
  await expect(panel).toContainText('Closes in');
  await expect(panel.locator('[data-slot="auction-live-slot"]')).toContainText('you can bid');
  // The start is a change of status: the person's record is read again with it.
  await expect.poll(recordReads).toBeGreaterThan(recordReadsBeforeTheStart);

  // No offer is made, so it fails at its close. Who took part still reads it, and why.
  const result = panel.locator('[data-slot="auction-ended-slot"]');
  await expect(result).toHaveAttribute('data-status', 'FAILED', { timeout: 40_000 });
  await expect(panel).toHaveAttribute('data-state', 'ENDED');
  await expect(panel.locator('[data-slot="auction-status-badge"]')).toHaveText('Failed');
  await expect(result).toContainText('This auction ended without a winner');
  await expect(result).toContainText('No bid was made.');
  await expect(panel.getByRole('timer')).toHaveCount(0);
  await expect(panel.getByRole('button')).toHaveCount(0);
  const endedAt = Date.now();

  // "Failed" is final: neither the auction nor the record is asked for again.
  await page.waitForTimeout(LONGER_THAN_THE_SLOWEST_POLL_MS);
  const readsLongAfterTheEnd = reads.filter((read) => read.at > endedAt + SETTLES_WITHIN_MS);
  expect(readsLongAfterTheEnd).toEqual([]);
});

test('the page of an ended auction reads well on a phone', async ({ page, seed, browseAs }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const auctions = await seed.auctionsToRead();
  const [, winner] = await seed.participants();
  await browseAs(winner.session);

  for (const status of ['CLOSED', 'AWARDED', 'SETTLED', 'FAILED', 'UNFULFILLED'] as const) {
    await test.step(status, async () => {
      await page.goto(auctionPagePath(auctions[status].id));
      const result = actionPanel(page).locator('[data-slot="auction-ended-slot"]');
      await expect(result).toHaveAttribute('data-status', status);

      const widerBy = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(widerBy).toBe(0);
    });
  }
});
