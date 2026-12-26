/**
 * The auctions list on the real backend: it shows each of the ten statuses under a tab with its
 * badge, the opening price in the auction's currency, and a status that the backend's clock
 * moves, without a reload.
 */
import {
  getAuction,
  labelOf,
  type Auction,
  type AuctionStatusName,
  type Page as PageOf,
} from '@oxneer/api';
import type { Locator, Page, Response } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { SEEDABLE_STATUSES } from './support/seed';

const AUCTIONS = `${ROUTES.admin}/auctions`;

/** The tab each status is under, by the tab's id in the address and its name on the screen. */
const TAB_OF: Record<AuctionStatusName, { id: string; label: string }> = {
  DRAFT: { id: 'draft', label: 'Drafts' },
  SCHEDULED: { id: 'draft', label: 'Drafts' },
  PUBLISHED: { id: 'upcoming', label: 'Upcoming' },
  LIVE: { id: 'live', label: 'Live' },
  CLOSED: { id: 'closed', label: 'Waiting for my decision' },
  AWARDED: { id: 'awarded', label: 'Needs settling' },
  SETTLED: { id: 'ended', label: 'Ended' },
  FAILED: { id: 'ended', label: 'Ended' },
  UNFULFILLED: { id: 'ended', label: 'Ended' },
  CANCELLED: { id: 'ended', label: 'Ended' },
};

/** A read of a page of rows: not the one auction a tab's count asks for. */
function isRowsRead(response: Response): boolean {
  const url = new URL(response.url());
  return url.pathname === '/api/v1/auctions' && url.searchParams.get('size') !== '1';
}

/** The read behind a tab's count: one auction asked for, and the total read from the answer. */
function isCountRead(response: Response): boolean {
  const url = new URL(response.url());
  return url.pathname === '/api/v1/auctions' && url.searchParams.get('size') === '1';
}

function statusesAsked(response: Response): string[] {
  return new URL(response.url()).searchParams.getAll('statuses').sort();
}

/** The list with only this auction in it: its title is searched for. */
function addressOf(title: string, tab?: string): string {
  const params = new URLSearchParams({ phrases: title });
  if (tab) params.set('status', tab);
  return `${AUCTIONS}?${params}`;
}

function rowOf(page: Page, title: string): Locator {
  return page.getByRole('row').filter({ hasText: title });
}

function badgeOf(row: Locator): Locator {
  return row.locator('[data-slot="auction-status-badge"]');
}

/**
 * By how many pixels the row is wider than what shows of it: the most that a box around it which
 * scrolls sideways, or the page itself, would have to be scrolled. 0 when the row fits.
 */
function sidewaysScrollNeededFor(row: Locator): Promise<number> {
  return row.evaluate((element) => {
    const page = document.documentElement;
    let most = page.scrollWidth - page.clientWidth;
    for (let box = element.parentElement; box; box = box.parentElement) {
      const scrollsSideways = ['auto', 'scroll'].includes(getComputedStyle(box).overflowX);
      if (scrollsSideways) most = Math.max(most, box.scrollWidth - box.clientWidth);
    }
    return most;
  });
}

/**
 * How much of an item's width shows inside the box around it that scrolls sideways: 1 when all
 * of it does. How far down the page the strip stands is no part of it.
 */
function shareShownInItsStrip(item: Locator): Promise<number> {
  return item.evaluate((element) => {
    let strip = element.parentElement;
    while (strip && !['auto', 'scroll'].includes(getComputedStyle(strip).overflowX)) {
      strip = strip.parentElement;
    }
    if (!strip) return 1;
    const shown = strip.getBoundingClientRect();
    const whole = element.getBoundingClientRect();
    const overlap = Math.min(whole.right, shown.right) - Math.max(whole.left, shown.left);
    return Math.max(0, overlap) / whole.width;
  });
}

/** How far down the page, or any box around an item, has been scrolled: 0 at the top. */
function scrolledDownAround(item: Locator): Promise<number> {
  return item.evaluate((element) => {
    let furthest = window.scrollY;
    for (let box = element.parentElement; box; box = box.parentElement) {
      furthest = Math.max(furthest, box.scrollTop);
    }
    return furthest;
  });
}

test('an auction about to start goes to Live and then to Failed on the list, without a reload', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(180_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await seed.auctionAboutToRun();
  let pagesLoaded = 0;
  page.on('load', () => (pagesLoaded += 1));
  let rowsRead = 0;
  page.on('response', (response) => {
    if (isRowsRead(response)) rowsRead += 1;
  });

  await page.goto(addressOf(auction.title));
  const badge = badgeOf(rowOf(page, auction.title));

  // It waits for its start: the list shows the start.
  await expect(badge).toHaveAttribute('data-status', 'PUBLISHED');
  await expect(badge).toHaveText('Published');

  // The backend's clock starts it. The list reads again by itself, and counts down to the close.
  await expect(badge).toHaveAttribute('data-status', 'LIVE', { timeout: 40_000 });
  await expect(badge).toHaveText('Live');
  const row = rowOf(page, auction.title);
  await expect(row.getByText(/^Ends in/)).toBeVisible();
  const { data: live } = await getAuction(auctioneer.session.api, auction.id, []);
  const secondsLeft = (Date.parse(live.closesAt ?? '') - Date.now()) / 1_000;
  const shown = await row.getByRole('timer').textContent();
  // "12s" or "0m 12s": the seconds until `closesAt` of the backend, give or take the read.
  const secondsShown = Number(/(\d+)s/.exec(shown ?? '')?.[1]);
  expect(Math.abs(secondsShown - secondsLeft)).toBeLessThan(3);

  // Nobody offers, so it fails at its close. While it is live the list reads every five
  // seconds: several times in the fifteen seconds it takes offers, not once in thirty.
  const readsWhenSeenLive = rowsRead;
  await expect(badge).toHaveAttribute('data-status', 'FAILED', { timeout: 40_000 });
  expect(rowsRead - readsWhenSeenLive).toBeGreaterThanOrEqual(2);
  await expect(badge).toHaveText('Failed');
  await expect(row.getByText(/^Ends in/)).toHaveCount(0);

  expect(pagesLoaded).toBe(1);

  // Every auction on the page has ended: nothing can move, and the list stops reading. The
  // slowest it reads otherwise is every thirty seconds, so that long is waited.
  const readsAtTheEnd = rowsRead;
  await page.waitForTimeout(33_000);
  expect(rowsRead).toBe(readsAtTheEnd);
});

test('each of the ten statuses is under a tab, with its badge and the backend’s word', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(240_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auctions = await seed.auctionsToRead();

  for (const status of SEEDABLE_STATUSES) {
    const seeded = auctions[status];
    const { data: read } = await getAuction(auctioneer.session.api, seeded.id, []);
    const tab = TAB_OF[status];

    const rows = page.waitForResponse(isRowsRead);
    await page.goto(addressOf(seeded.title, tab.id));
    const asked = statusesAsked(await rows);

    // The tab asks for statuses the backend knows, and the one of this auction is among them.
    expect(asked, `the tab of ${status}`).toContain(status);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab.label}`) })).toHaveAttribute(
      'data-state',
      'active',
    );
    const badge = badgeOf(rowOf(page, seeded.title));
    await expect(badge, `the badge of ${status}`).toHaveAttribute('data-status', status);
    await expect(badge).toHaveText(labelOf(read.status.type));
  }
});

test('every tab counts its auctions, and shows only those', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  test.setTimeout(240_000);
  await seed.auctionsToRead();
  await browseAs(seededAdministrator);
  // What the backend answered last to the page's own count of each tab, by the statuses asked.
  // Other tests make auctions meanwhile, and a count is up to thirty seconds old by design: a
  // total read apart from the page would be another number.
  const totalAnswered = new Map<string, number>();
  page.on('response', async (response) => {
    if (!isCountRead(response) || !response.ok()) return;
    const answer = (await response.json()) as PageOf<Auction>;
    totalAnswered.set(statusesAsked(response).join(), answer.page.totalRecords);
  });
  await page.goto(AUCTIONS);
  await expect(page.locator('tbody tr').first()).toBeVisible();

  const tabs = [
    ['Drafts', ['DRAFT', 'SCHEDULED']],
    ['Upcoming', ['PUBLISHED']],
    ['Live', ['LIVE']],
    ['Waiting for my decision', ['CLOSED']],
    ['Needs settling', ['AWARDED']],
    ['Ended', ['CANCELLED', 'FAILED', 'SETTLED', 'UNFULFILLED']],
  ] as const;

  for (const [label, statuses] of tabs) {
    const tab = page.getByRole('tab', { name: new RegExp(`^${label}`) });
    // The count beside the name is the backend's total for exactly these statuses.
    await expect
      .poll(async () => {
        const total = totalAnswered.get(statuses.join());
        return total !== undefined && (await tab.textContent()) === `${label}${total}`;
      })
      .toBe(true);
    expect(totalAnswered.get(statuses.join()), `auctions under ${label}`).toBeGreaterThan(0);

    const rows = page.waitForResponse(
      (response) => isRowsRead(response) && statusesAsked(response).join() === statuses.join(),
    );
    await tab.click();
    const answer = (await (await rows).json()) as { content: Auction[] };

    // The rows of the tab before stay until the answer is shown, so the rows are given a moment.
    const badges = page.locator('tbody [data-slot="auction-status-badge"]');
    await expect(async () => {
      const names = await badges.evaluateAll((all) =>
        all.map((badge) => badge.getAttribute('data-status')),
      );
      expect(names.length).toBe(answer.content.length);
      for (const name of names) expect(statuses, `a row under ${label}`).toContain(name);
    }).toPass({ timeout: 10_000 });
  }
});

test('the opening price shows in the auction’s currency, and the start in the viewer’s time', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(240_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const { PUBLISHED: seeded, DRAFT: draft } = await seed.auctionsToRead();
  const { data: read } = await getAuction(auctioneer.session.api, seeded.id);

  // The list asks for the unit, which holds the price.
  const rows = page.waitForResponse(isRowsRead);
  await page.goto(addressOf(seeded.title));
  expect((await rows).request().headers()['x-expand']).toBe('unit');

  const row = rowOf(page, seeded.title);
  expect(read.settings.currency).toBe('INR');
  expect(read.unit?.openingPrice).toBe(10_000);
  await expect(row.locator('[data-slot="money"]')).toHaveText('₹10,000.00');
  // The access and the direction are one word each; the backend's sentence is the tooltip.
  await expect(row.getByText('Public', { exact: true })).toHaveAttribute(
    'title',
    labelOf(read.accessibility),
  );
  await expect(row.getByText('Forward', { exact: true })).toHaveAttribute(
    'title',
    labelOf(read.direction),
  );
  // The row fits the table: its actions are reached without scrolling sideways. How far down the
  // row stands is no part of this: "Needs attention" above the table is as long as its entries.
  await expect(row.getByRole('button', { name: /actions/i })).toBeVisible();
  expect(await sidewaysScrollNeededFor(row)).toBe(0);
  const start = new Date(read.schedule?.startTime ?? '');
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  await expect(row).toContainText(day.format(start));

  // A draft has a price too, and no start yet.
  await page.goto(addressOf(draft.title));
  await expect(rowOf(page, draft.title)).toContainText('Not scheduled');
  await expect(rowOf(page, draft.title).locator('[data-slot="money"]')).toHaveText('₹10,000.00');
});

test('the rows’ places show while the first answer is on its way, and a cut connection is said', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);
  const isList = (url: URL) => url.pathname === '/api/v1/auctions';
  // The real answer, held back for a moment.
  await page.route(isList, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });

  await page.goto(AUCTIONS);

  await expect(page.getByLabel('Loading auctions').filter({ visible: true })).toBeVisible();
  await expect(page.locator('tbody [data-slot="auction-status-badge"]')).toHaveCount(16);
  await expect(page.getByLabel('Loading auctions')).toHaveCount(0);

  // No backend answers like this, so the connection is cut in the browser. A later read that
  // fails keeps the rows that were read, and says that they are old.
  await page.unroute(isList);
  await page.route(isList, (route) => route.abort());
  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByText('The list could not be read again.')).toBeVisible();
  await expect(page.locator('tbody [data-slot="auction-status-badge"]')).toHaveCount(16);

  await page.unroute(isList);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('The list could not be read again.')).toHaveCount(0);

  // With nothing read before, the page says what is wrong in place of the table.
  await page.route(isList, (route) => route.abort());
  await page.reload();
  const problem = page.getByRole('alert').filter({ hasText: 'The server could not be reached' });
  await expect(problem).toBeVisible();
  await page.unroute(isList);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('tbody [data-slot="auction-status-badge"]')).toHaveCount(16);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the auctions are cards with the status, the price and the start', async ({
    page,
    browseAs,
    seed,
  }) => {
    test.setTimeout(240_000);
    const auctioneer = await seed.auctioneer();
    await browseAs(auctioneer.session);
    const { LIVE: live } = await seed.auctionsToRead();

    await page.goto(addressOf(live.title, 'live'));

    // Seven tabs are wider than a phone: the strip is moved to the tab that is chosen. It is
    // looked at once every count is shown, because each count pushes the tabs after it. The
    // browser scrolls by whole pixels, so a fraction of one may stay cut off.
    await expect(page.getByRole('tab').filter({ hasText: /\d$/ })).toHaveCount(7);
    // Only the strip is moved: the page stays at its top, whatever "Needs attention" holds above.
    const liveTab = page.getByRole('tab', { name: /^Live/ });
    await expect.poll(() => shareShownInItsStrip(liveTab)).toBeGreaterThan(0.95);
    expect(await scrolledDownAround(liveTab)).toBe(0);
    const card = page.getByRole('article').filter({ hasText: live.title });
    await expect(card).toHaveCount(1);
    await expect(page.getByRole('table')).toBeHidden();
    await expect(card.locator('[data-slot="auction-status-badge"]')).toHaveAttribute(
      'data-status',
      'LIVE',
    );
    await expect(card.locator('[data-slot="money"]')).toHaveText('₹10,000.00');
    await expect(card.getByText(/^Ends in/)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
