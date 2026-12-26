/**
 * The view of an auction on the real backend: its header, its tabs and its actions in each of the
 * ten statuses and for a viewer who may only read, and a status the backend's clock moves under
 * the screen.
 */
import { getAuction, labelOf, type AuctionStatusName } from '@oxneer/api';
import type { Locator, Page, Response } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { SEEDABLE_STATUSES } from './support/seed';
import { seedRole, seedStaffUser } from './support/seed/users';

const AUCTIONS = `${ROUTES.admin}/auctions`;

function viewOf(auctionId: string, tab?: string): string {
  const path = `${AUCTIONS}/${auctionId}/view`;
  return tab ? `${path}?tab=${tab}` : path;
}

/** A read of this one auction, as the view polls it: not of its participants or its rules. */
function isReadOf(auctionId: string) {
  return (response: Response) =>
    new URL(response.url()).pathname === `/api/v1/auctions/${auctionId}`;
}

function badgeOf(page: Page): Locator {
  return page.locator('[data-slot="auction-status-line"] [data-slot="auction-status-badge"]');
}

async function tabNames(page: Page): Promise<string[]> {
  // A tab holds its name twice, one for a phone and one for a desk: the one on screen counts.
  const tabs = page.getByRole('tablist', { name: 'Parts of the auction' }).getByRole('tab');
  return tabs.evaluateAll((all) => all.map((tab) => (tab as HTMLElement).innerText.trim()));
}

async function menuItems(page: Page): Promise<string[]> {
  await page.getByRole('button', { name: 'More actions' }).click();
  const names = await page.getByRole('menuitem').allInnerTexts();
  await page.keyboard.press('Escape');
  return names.map((name) => name.trim());
}

const SETUP_TABS = ['Overview', 'Item and price', 'Rules', 'Dates and steps'];
const ONCE_PUBLISHED = [...SETUP_TABS, 'Participants', 'History'];

interface Shell {
  tabs: string[];
  /** The buttons that lead into the setup. */
  buttons: string[];
  /** What the "More actions" menu holds; none when there is no menu. */
  menu: string[];
}

const BEING_SET_UP: Shell = {
  tabs: [...SETUP_TABS, 'History'],
  buttons: ['Edit setup', 'Review and publish'],
  menu: ['Delete auction…'],
};
const TAKES_PEOPLE: Shell = { tabs: ONCE_PUBLISHED, buttons: [], menu: ['Cancel auction…'] };
const READ_ONLY: Shell = { tabs: ONCE_PUBLISHED, buttons: [], menu: [] };

/** What someone who may do everything is shown, by the auction's status. */
const SHELL_OF: Record<AuctionStatusName, Shell> = {
  DRAFT: BEING_SET_UP,
  SCHEDULED: BEING_SET_UP,
  PUBLISHED: TAKES_PEOPLE,
  LIVE: TAKES_PEOPLE,
  CLOSED: READ_ONLY,
  AWARDED: READ_ONLY,
  SETTLED: READ_ONLY,
  CANCELLED: READ_ONLY,
  FAILED: READ_ONLY,
  UNFULFILLED: READ_ONLY,
};

test('each of the ten statuses opens with its badge, its tabs and its actions', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  test.setTimeout(240_000);
  const auctions = await seed.auctionsToRead();
  await browseAs(seededAdministrator);

  for (const status of SEEDABLE_STATUSES) {
    const seeded = auctions[status];
    const { data: read } = await getAuction(seededAdministrator.api, seeded.id, []);
    const shell = SHELL_OF[status];

    await page.goto(viewOf(seeded.id));

    await expect(page.getByRole('heading', { level: 1, name: seeded.title })).toBeVisible();
    await expect(badgeOf(page), `the badge of ${status}`).toHaveAttribute('data-status', status);
    await expect(badgeOf(page)).toHaveText(labelOf(read.status.type));
    expect(await tabNames(page), `the tabs of ${status}`).toEqual(shell.tabs);

    const actions = page.locator('[data-slot="auction-view-actions"]');
    for (const button of ['Edit setup', 'Review and publish']) {
      // A link, or a button where the action waits for something (a draft has no schedule).
      await expect(
        actions.locator('a, button').filter({ hasText: button }),
        `“${button}” of ${status}`,
      ).toHaveCount(shell.buttons.includes(button) ? 1 : 0);
    }
    if (shell.menu.length === 0) {
      await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
    } else {
      expect(await menuItems(page), `the menu of ${status}`).toEqual(shell.menu);
    }
  }
});

test('the header says who set the status and why, and counts down to what is awaited', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(240_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auctions = await seed.auctionsToRead();
  const statusLine = page.locator('[data-slot="auction-status-line"]');
  const countdown = page.locator('[data-slot="auction-countdown"]');

  // The auctioneer cancelled it: the header names them and the cause.
  await page.goto(viewOf(auctions.CANCELLED.id));
  await expect(statusLine).toContainText(`by ${auctioneer.username}`);
  await expect(statusLine).toContainText('Cancelled by the auctioneer');
  await expect(countdown).toHaveCount(0);

  // The backend's clock closed it with no offer: a job of the platform, and its cause.
  await page.goto(viewOf(auctions.FAILED.id));
  await expect(statusLine).toContainText('by the platform');
  await expect(statusLine).toContainText('No offers were made');

  // A published auction waits for its start, a live one for its close, a closed one for a decision.
  await page.goto(viewOf(auctions.PUBLISHED.id));
  await expect(countdown).toContainText('Starts in');
  await expect(countdown.getByRole('timer')).toHaveText(/\d+m/);

  await page.goto(viewOf(auctions.LIVE.id));
  await expect(countdown).toContainText('Closes in');

  await page.goto(viewOf(auctions.CLOSED.id));
  await expect(countdown).toContainText('Award to decide in');

  // A draft's publishing waits for its schedule, and says so where it is asked for.
  await page.goto(viewOf(auctions.DRAFT.id));
  const publish = page.getByRole('button', { name: /^Review and publish/ });
  await expect(publish).toHaveAttribute('aria-disabled', 'true');
  await publish.focus();
  await expect(page.getByRole('tooltip')).toContainText('Set its schedule first');

  // A scheduled one leads to the review, where publishing is decided.
  await page.goto(viewOf(auctions.SCHEDULED.id));
  await page.getByRole('link', { name: 'Review and publish' }).click();
  await expect(page).toHaveURL(new RegExp(`/auctions/${auctions.SCHEDULED.id}/edit\\?step=6$`));
});

test('who may only read auctions sees the overview and no action, before, during and after the run', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  test.setTimeout(240_000);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_auction_reader',
    label: 'Auction reader of a test',
    permissions: [P.auctions.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_auctionreader',
    firstName: 'Rhea',
    lastName: 'Reader',
    role,
  });
  const auctions = await seed.auctionsToRead();
  await browseAs(reader.session);
  // The view asks the backend for nothing this viewer may not have.
  const refusedToThePage: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });

  for (const status of ['SCHEDULED', 'LIVE', 'AWARDED'] as const) {
    await page.goto(viewOf(auctions[status].id));

    await expect(badgeOf(page)).toHaveAttribute('data-status', status);
    expect(await tabNames(page), `the tabs of ${status}`).toEqual(['Overview']);
    await expect(page.locator('[data-slot="auction-view-actions"]')).toHaveCount(0);
  }

  // A link to a tab the viewer may not read opens the view, on its overview.
  await page.goto(viewOf(auctions.LIVE.id, 'people'));
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('data-state', 'active');
  expect(refusedToThePage).toEqual([]);
});

test('an auction about to start turns Live and then Failed on its view, without a reload, and is then left alone', async ({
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
  let reads = 0;
  page.on('response', (response) => {
    if (isReadOf(auction.id)(response)) reads += 1;
  });

  await page.goto(viewOf(auction.id));
  const badge = badgeOf(page);
  const countdown = page.locator('[data-slot="auction-countdown"]');

  // It waits for its start, and can be cancelled.
  await expect(badge).toHaveAttribute('data-status', 'PUBLISHED');
  await expect(countdown).toContainText('Starts in');
  await expect(page.getByRole('button', { name: 'More actions' })).toBeVisible();

  // The backend's clock starts it. The view reads again by itself and counts down to the close.
  await expect(badge).toHaveAttribute('data-status', 'LIVE', { timeout: 40_000 });
  await expect(badge).toHaveText('Live');
  await expect(countdown).toContainText('Closes in');
  const { data: live } = await getAuction(auctioneer.session.api, auction.id, []);
  const secondsLeft = (Date.parse(live.closesAt ?? '') - Date.now()) / 1_000;
  const secondsShown = Number(
    /(\d+)s/.exec((await countdown.getByRole('timer').textContent()) ?? '')?.[1],
  );
  expect(Math.abs(secondsShown - secondsLeft)).toBeLessThan(3);

  // Nobody offers, so it fails at its close. While it is live the view reads every three
  // seconds: several times in the fifteen seconds it takes offers, not once in thirty.
  const readsWhenSeenLive = reads;
  await expect(badge).toHaveAttribute('data-status', 'FAILED', { timeout: 40_000 });
  expect(reads - readsWhenSeenLive).toBeGreaterThanOrEqual(3);
  await expect(page.locator('[data-slot="auction-status-line"]')).toContainText(
    'No offers were made',
  );
  // Nothing can be done to an auction that has ended.
  await expect(countdown).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  expect(pagesLoaded).toBe(1);

  // Its status is final: nothing can move it, and the view stops reading. The slowest it reads
  // otherwise is every thirty seconds, so that long is waited.
  const readsAtTheEnd = reads;
  await page.waitForTimeout(33_000);
  expect(reads).toBe(readsAtTheEnd);
});

test('an auction that is not there is said, with the way back to the list', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);

  await page.goto(viewOf('000000000000000000000000'));

  const problem = page.getByRole('alert').filter({ hasText: 'This auction was not found' });
  await expect(problem).toBeVisible();
  await problem.getByRole('link', { name: 'Back to auctions' }).click();
  await expect(page).toHaveURL(new RegExp(`${AUCTIONS}$`));
});

test('the header’s places show while the auction is read, and a read that fails later keeps what was read', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(240_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const { PUBLISHED: auction } = await seed.auctionsToRead();
  const isThisAuction = (url: URL) => url.pathname === `/api/v1/auctions/${auction.id}`;
  // The real answer, held back for a moment.
  await page.route(isThisAuction, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });

  await page.goto(viewOf(auction.id));

  await expect(page.getByLabel('Loading auction')).toBeVisible();
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');
  await expect(page.getByLabel('Loading auction')).toHaveCount(0);

  // No backend answers like this, so the connection is cut in the browser. The view reads again
  // when its window gets the focus back; the read fails, and what was read stays.
  await page.unroute(isThisAuction);
  await page.route(isThisAuction, (route) => route.abort());
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));

  await expect(page.getByText('The auction could not be read again.')).toBeVisible({
    timeout: 45_000,
  });
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');
  await expect(page.getByRole('heading', { level: 1, name: auction.title })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the header fits, and the tab strip is moved to the open tab', async ({
    page,
    browseAs,
    seededAdministrator,
    seed,
  }) => {
    test.setTimeout(240_000);
    const { LIVE: live } = await seed.auctionsToRead();
    await browseAs(seededAdministrator);

    await page.goto(viewOf(live.id, 'history'));

    await expect(badgeOf(page)).toHaveAttribute('data-status', 'LIVE');
    const history = page.getByRole('tab', { name: 'History' });
    await expect(history).toHaveAttribute('data-state', 'active');
    await expect(history).toBeInViewport({ ratio: 0.95 });
    await expect(page.locator('[data-slot="auction-countdown"]')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
