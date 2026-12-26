/**
 * The overview of an auction on the real backend: what each status carries, the schedule with
 * the entry's close, the round from the start on, the people emailed about the auction, and a
 * close that a late offer moves while the screen is open.
 */
import { getAuction, listAuctionSteps, nameOf, type Auction } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { auctionWithSoftClose, MOST_EXTENSIONS, placeLowestOffer } from './30-running';
import { expect, test } from './support/fixtures';
import type { SeededUser } from './support/seed';
import { statusOfSeeded } from './support/seed/auctions';

function viewOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view`;
}

function overview(page: Page): Locator {
  return page.locator('[data-slot="overview-tab"]');
}

/** A card of the overview, by its title. */
function card(page: Page, title: string): Locator {
  return overview(page)
    .locator('div.border')
    .filter({ has: page.getByText(title, { exact: true }) })
    .first();
}

/** The value of a row, by the row's label. */
function row(within: Locator, label: string): Locator {
  return within
    .locator('div')
    .filter({ has: within.page().getByText(label, { exact: true }) })
    .last();
}

function statusNote(page: Page): Locator {
  return page.locator('[data-slot="status-note"]');
}

/** The instant a row shows, as the page wrote it for machines. */
async function instantShownIn(row: Locator): Promise<number> {
  const written = await row.locator('time').first().getAttribute('datetime');
  return Date.parse(written ?? '');
}

async function read(auctioneer: SeededUser, auctionId: string): Promise<Auction> {
  return (await getAuction(auctioneer.session.api, auctionId, [])).data;
}

test('before the start the overview shows the dates, the entry’s close and who is emailed', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const [auctioneer, auctions] = await Promise.all([seed.auctioneer(), seed.auctionsToRead()]);
  const published = await read(auctioneer, auctions.PUBLISHED.id);
  await browseAs(auctioneer.session);

  await page.goto(viewOf(auctions.PUBLISHED.id));

  const schedule = card(page, 'Schedule');
  expect(await instantShownIn(row(schedule, 'Start'))).toBe(
    Date.parse(published.schedule?.startTime ?? ''),
  );
  expect(await instantShownIn(row(schedule, 'End'))).toBe(Date.parse(published.closesAt ?? ''));
  await expect(row(schedule, 'Entry closes')).toContainText(
    'Nobody enters once the auction has started',
  );
  expect(await instantShownIn(row(schedule, 'Entry closes'))).toBe(
    Date.parse(published.entryClosesAt ?? ''),
  );
  await expect(row(schedule, 'Auction time zone')).toContainText('Asia/Kolkata');
  // Nothing has moved the close, and no round exists before the start.
  await expect(schedule).not.toContainText('Current close');
  await expect(card(page, 'Round')).toHaveCount(0);
  await expect(statusNote(page)).toHaveCount(0);

  const people = card(page, 'Auctioneers');
  await expect(people.locator('[data-slot="auctioneer"]')).toHaveCount(1);
  await expect(people).toContainText('Asha Auctioneer');
  await expect(people).toContainText(`@${auctioneer.username}`);
  await expect(people).toContainText(auctioneer.emailId);

  // A draft has no dates yet, and says where they are set.
  await page.goto(viewOf(auctions.DRAFT.id));
  await expect(card(page, 'Schedule')).toContainText('This auction has no dates yet');
});

test('from the start on the overview shows the round, and each ending says what it carries', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(180_000);
  const [auctioneer, auctions] = await Promise.all([seed.auctioneer(), seed.auctionsToRead()]);
  await browseAs(auctioneer.session);

  await page.goto(viewOf(auctions.LIVE.id));
  const liveRound = card(page, 'Round');
  await expect(liveRound).toContainText('Taking offers');
  await expect(row(liveRound, 'Offers')).toContainText('Open offers');
  await expect(row(liveRound, 'Standing price')).toContainText('₹10,000.00');
  await expect(row(liveRound, 'Close moved by late offers')).toContainText('Not moved');
  await expect(statusNote(page)).toHaveCount(0);

  await page.goto(viewOf(auctions.AWARDED.id));
  const endedRound = card(page, 'Round');
  await expect(endedRound).toContainText('Closed');
  await expect(row(endedRound, 'Standing price')).toContainText('₹10,200.00');
  await expect(statusNote(page)).toHaveCount(0);

  await page.goto(viewOf(auctions.CANCELLED.id));
  await expect(statusNote(page)).toContainText('Cancelled by the auctioneer');
  await expect(statusNote(page)).toContainText('The reason every participant was emailed');
  await expect(statusNote(page)).toContainText('Seeded as cancelled');
  // It never started: it has no round.
  await expect(card(page, 'Round')).toHaveCount(0);

  await page.goto(viewOf(auctions.CLOSED.id));
  const closed = await read(auctioneer, auctions.CLOSED.id);
  await expect(statusNote(page)).toContainText('The award waits for a decision');
  await expect(statusNote(page)).toContainText('the auction fails and nobody wins');
  expect(await instantShownIn(statusNote(page))).toBe(
    Date.parse(closed.status.details?.confirmationDueAt ?? ''),
  );

  await page.goto(viewOf(auctions.FAILED.id));
  await expect(statusNote(page)).toContainText('No offers were made');

  await page.goto(viewOf(auctions.UNFULFILLED.id));
  const unfulfilled = await read(auctioneer, auctions.UNFULFILLED.id);
  const steps = await listAuctionSteps(auctioneer.session.api, auctions.UNFULFILLED.id);
  const missed = steps.find((step) => step.id === unfulfilled.status.details?.stepId);
  await expect(statusNote(page)).toContainText('The winner missed a mandatory step');
  await expect(statusNote(page)).toContainText(
    `“${missed?.name}” was not completed by its deadline`,
  );
});

test('a late offer moves the close under the open overview, which then shows both ends', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const { auction, auctioneer, bidder } = await auctionWithSoftClose(seed);
  await browseAs(auctioneer.session);
  await page.goto(viewOf(auction.id));

  // The soft close has a limit, so the latest possible close is known before the start.
  const schedule = card(page, 'Schedule');
  await expect(row(schedule, 'Latest possible close')).toBeVisible();
  await expect(schedule).not.toContainText('Current close');

  await expect
    .poll(() => statusOfSeeded(auctioneer.session, auction.id), { timeout: 40_000 })
    .toBe('LIVE');
  await placeLowestOffer(bidder.session, auction.id);
  const moved = await read(auctioneer, auction.id);
  expect(moved.round?.extensions).toBe(1);

  // No reload: the view reads a live auction again by itself.
  await expect(row(schedule, 'Current close')).toContainText('Moved once by late offers.', {
    timeout: 20_000,
  });
  expect(await instantShownIn(row(schedule, 'Current close'))).toBe(
    Date.parse(moved.closesAt ?? ''),
  );
  expect(await instantShownIn(row(schedule, 'Scheduled end'))).toBe(
    Date.parse(moved.schedule?.endTime ?? ''),
  );
  expect(await instantShownIn(row(schedule, 'Latest possible close'))).toBe(
    Date.parse(moved.latestPossibleClose ?? ''),
  );
  expect(nameOf(moved.status.type)).toBe('LIVE');
  expect(MOST_EXTENSIONS).toBeGreaterThan(1);

  const round = card(page, 'Round');
  await expect(row(round, 'Close moved by late offers')).toContainText('Once');
  await expect(row(round, 'Standing price')).toContainText('₹10,100.00');
  // The header counts down to the moved close, not to the scheduled end.
  await expect(page.locator('[data-slot="auction-countdown"] time')).toHaveAttribute(
    'datetime',
    new Date(moved.closesAt ?? '').toISOString(),
  );
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the cards stand under each other and fit the screen', async ({ page, browseAs, seed }) => {
    test.setTimeout(120_000);
    const [auctioneer, auctions] = await Promise.all([seed.auctioneer(), seed.auctionsToRead()]);
    await browseAs(auctioneer.session);

    await page.goto(viewOf(auctions.CLOSED.id));

    await expect(statusNote(page)).toBeVisible();
    await expect(card(page, 'Schedule')).toBeVisible();
    await expect(card(page, 'Round')).toBeVisible();
    await expect(card(page, 'Auctioneers')).toBeVisible();
    // Under each other: each card begins below the one before it.
    const bounds = async (title: string) => {
      const box = await card(page, title).boundingBox();
      if (!box) throw new Error(`The card "${title}" has no place on the screen.`);
      return box;
    };
    const [schedule, round, auctioneers] = [
      await bounds('Schedule'),
      await bounds('Round'),
      await bounds('Auctioneers'),
    ];
    expect(round.y).toBeGreaterThanOrEqual(schedule.y + schedule.height);
    expect(auctioneers.y).toBeGreaterThanOrEqual(round.y + round.height);
    const widerBy = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(widerBy).toBe(0);
  });
});
