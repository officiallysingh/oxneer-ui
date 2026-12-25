/**
 * The auctions list on the real backend: the filter by listing, the order by title, and what a
 * row says besides its status (ui-status A.9 and "Not built yet").
 */
import { getAuction } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { AUCTIONS, findInList, listingOf } from './20-support';
import { expect, test } from './support/fixtures';

/** The titles of the rows on the screen, from the top. */
async function titlesShown(page: Page, titles: string[]): Promise<string[]> {
  const rows = await page.getByRole('row').allInnerTexts();
  return rows.flatMap((row) => titles.filter((title) => row.includes(title)));
}

/** Waits for a read of the rows in this order; `null` is the backend's own, with no `sort` sent. */
function rowsReadSortedBy(page: Page, sort: string | null): Promise<unknown> {
  return page.waitForResponse((answer) => {
    const url = new URL(answer.url());
    const isRowsRead = url.pathname === '/api/v1/auctions' && url.searchParams.get('size') !== '1';
    return isRowsRead && url.searchParams.get('sort') === sort;
  });
}

test('the list is narrowed to the auctions of a listing found by its name, and the link keeps it', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const sought = await seed.auction('SCHEDULED');
  const other = await seed.auction('SCHEDULED');
  const listing = await listingOf(auctioneer.session, sought);

  await page.goto(`${AUCTIONS}?status=draft`);
  await page.getByRole('button', { name: 'Listings' }).click();
  await page.getByLabel('Search listings by name').fill(listing.name);
  await page.getByRole('checkbox', { name: listing.name }).check();
  await page.keyboard.press('Escape');

  await expect(page).toHaveURL(new RegExp(`listings=${listing.id}`));
  await expect(page.getByRole('row').filter({ hasText: sought.title })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: other.title })).toHaveCount(0);
  await expect(page.getByText(/Showing 1–1 of 1 auctions/)).toBeVisible();
  const chip = `Remove filter Listing: ${listing.name}`;
  await expect(page.getByRole('button', { name: chip })).toBeVisible();

  // The link holds the id; a reader of the link gets the name from the backend.
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: sought.title })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Listings 1' })).toBeVisible();

  await page.getByRole('button', { name: chip }).click();
  await expect(page).not.toHaveURL(/listings=/);
  await expect(page.getByText(/Showing 1–1 of 1 auctions/)).toHaveCount(0);
});

test('the header of the title sorts the list: A to Z, Z to A, then the latest start first again', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const first = await seed.auction('SCHEDULED');
  const second = await seed.auction('SCHEDULED');
  const listings = [
    await listingOf(auctioneer.session, first),
    await listingOf(auctioneer.session, second),
  ];
  const titles = [first.title, second.title];
  const aToZ = [...titles].sort();
  // Two auctions, whatever else the database holds: the ones of these two listings.
  const onlyThese = new URLSearchParams(listings.map((listing) => ['listings', listing.id]));

  let rowsRead = rowsReadSortedBy(page, null);
  await page.goto(`${AUCTIONS}?${onlyThese}`);
  await rowsRead;
  await expect(page.getByText(/Showing 1–2 of 2 auctions/)).toBeVisible();
  const header = page.getByRole('columnheader', { name: 'Auction', exact: true });
  await expect(header).toHaveAttribute('aria-sort', 'none');

  rowsRead = rowsReadSortedBy(page, 'title,asc');
  await header.getByRole('button').click();
  await rowsRead;
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(() => titlesShown(page, titles)).toEqual(aToZ);

  rowsRead = rowsReadSortedBy(page, 'title,desc');
  await header.getByRole('button').click();
  await rowsRead;
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect.poll(() => titlesShown(page, titles)).toEqual([...aToZ].reverse());

  rowsRead = rowsReadSortedBy(page, null);
  await header.getByRole('button').click();
  await rowsRead;
  await expect(header).toHaveAttribute('aria-sort', 'none');
});

test('a row names its auctioneers and since when it has its status; a closed one is marked as waiting, a live one shows its standing price', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const { CLOSED: closed, PUBLISHED: published, LIVE: live } = await seed.auctionsToRead();
  const { data: read } = await getAuction(auctioneer.session.api, closed.id, []);
  const person = read.auctioneers?.[0];
  if (!person) throw new Error('The seeded auction names no auctioneer.');

  const closedRow = await findInList(page, closed.title, 'closed');
  await expect(closedRow).toContainText(`${person.firstName} ${person.lastName}`.trim());
  // The seed made it a moment ago: today, so the time of day.
  await expect(closedRow.getByText(/^since \d{1,2}:\d{2} [AP]M /)).toBeVisible();
  await expect(closedRow.getByText('Waits for your decision')).toBeVisible();

  const publishedRow = await findInList(page, published.title, 'upcoming');
  await expect(publishedRow.getByText(/^since /)).toBeVisible();
  await expect(publishedRow.getByText('Waits for your decision')).toHaveCount(0);
  await expect(publishedRow.locator('[data-slot="auction-live-price"]')).toHaveCount(0);

  // A live row also says what its round stands at.
  const { data: running } = await getAuction(auctioneer.session.api, live.id, []);
  const standingPrice = running.round?.standingPrice;
  if (typeof standingPrice !== 'number') throw new Error('The live auction has no standing price.');
  const liveRow = await findInList(page, live.title, 'live');
  const amount = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 }).format(standingPrice);
  await expect(liveRow.locator('[data-slot="auction-live-price"]')).toHaveText(
    `Standing ₹${amount}`,
  );
});

test('on a phone the order is chosen from a menu, and the listings are in the filter sheet', async ({
  page,
  browseAs,
  seed,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await seed.auction('SCHEDULED');
  const listing = await listingOf(auctioneer.session, auction);

  await page.goto(`${AUCTIONS}?status=draft`);
  const rowsRead = rowsReadSortedBy(page, 'title,asc');
  await page.getByRole('button', { name: 'Sorted: latest start first' }).click();
  await page.getByRole('menuitemradio', { name: 'Title, A to Z' }).click();
  await rowsRead;
  await expect(page.getByRole('button', { name: 'Sorted: title, a to z' })).toBeVisible();

  await page.getByRole('button', { name: 'Filters' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Search listings by name').fill(listing.name);
  await sheet.getByRole('checkbox', { name: listing.name }).check();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('button', { name: 'Filters, 1 active' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: auction.title })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(1);
});
