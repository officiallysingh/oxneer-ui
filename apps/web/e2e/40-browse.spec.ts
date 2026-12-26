/**
 * Browse: the grid of the home page on the real backend. It reads `GET /auctions/visible` for
 * whoever looks, signed in or not, and follows an auction from upcoming to live to gone.
 */
import { ROUTES } from '@/lib/routes';

import { browseGrid, cardOf, join, publishedAuctionWith, searchGridFor } from './40-support';
import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';

const VISIBLE = '/api/v1/auctions/visible';

const statusOn = (card: ReturnType<typeof cardOf>) =>
  card.locator('[data-slot="auction-status-badge"]');
const ownStateOn = (card: ReturnType<typeof cardOf>) =>
  card.locator('[data-slot="auction-card-own-state"]');

test('a visitor reads the auctions anyone may see: status, price, times and the picture', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWith(seed, seededAdministrator, {});
  const listRead = page.waitForResponse((answer) => new URL(answer.url()).pathname === VISIBLE);

  await page.goto(ROUTES.home);

  // Nobody is signed in, and the list answers.
  expect((await listRead).status()).toBe(200);
  await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  await expect(browseGrid(page).locator('[data-slot="auction-card"]').first()).toBeVisible();

  await searchGridFor(page, auction.title);
  const card = cardOf(page, auction.title);
  await expect(card).toBeVisible();
  await expect(browseGrid(page).locator('[data-slot="auction-grid-count"]')).toHaveText(
    '1 auction',
  );

  await expect(statusOn(card)).toHaveAttribute('data-status', 'PUBLISHED');
  await expect(statusOn(card)).toHaveText('Upcoming');
  // Which category the seed's listing has depends on what the shared database holds.
  await expect(card).toContainText(/Selling · \S.* · \S/);
  await expect(card).toContainText('Opening bid');
  await expect(card.locator('[data-slot="money"]')).toHaveText('₹10,000.00');
  // The seed's auction starts within the hour: its start is counted down, its end is a date.
  await expect(card).toContainText('Starts in');
  await expect(card.getByRole('timer')).toHaveText(/^\d+m \d\ds$/);
  await expect(card).toContainText(/Ends \d+ \w+ \d{4}, \d+:\d\d [AP]M/);
  await expect(ownStateOn(card)).toHaveCount(0);

  // The picture of the listing is one the browser could read, without a sign-in.
  const picture = card.locator('img[data-slot="picture"]');
  await expect(picture).toHaveAttribute('src', /\/api\/v1\/listings\/[^/]+\/thumbnail\/content$/);
  await expect
    .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);

  await card.click();
  await expect(page).toHaveURL(new RegExp(`/auctions/${auction.id}$`));
});

test('a listing without a picture has the placeholder in its place', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWith(seed, seededAdministrator, { picture: false });

  await page.goto(ROUTES.home);
  await searchGridFor(page, auction.title);

  const card = cardOf(page, auction.title);
  await expect(card.locator('[data-slot="auction-card-no-picture"]')).toBeVisible();
  await expect(card.locator('img')).toHaveCount(0);
});

test('a participant sees which auctions they joined, and a buying auction in its own currency', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const [bela] = await seed.participants();
  const joined = await publishedAuctionWith(seed, seededAdministrator, { picture: false });
  const buying = await publishedAuctionWith(seed, seededAdministrator, {
    picture: false,
    change: {
      direction: 'REVERSE',
      settings: { currency: 'USD', timeZone: 'Asia/Dubai', roundingMode: 'HALF_UP' },
    },
  });
  await join(bela.session, joined.id);
  await browseAs(bela.session);

  await page.goto(ROUTES.home);

  await searchGridFor(page, joined.title);
  await expect(ownStateOn(cardOf(page, joined.title))).toHaveText('Joined');

  // The other one they have nothing to do with: no state of their own.
  await searchGridFor(page, buying.title);
  const card = cardOf(page, buying.title);
  await expect(card).toBeVisible();
  await expect(ownStateOn(card)).toHaveCount(0);
  await expect(card).toContainText(/Buying · \S.* · \S/);
  await expect(card).toContainText('Opening ask');
  await expect(card.locator('[data-slot="money"]')).toHaveText('$10,000.00');

  // "Buying" asks the backend for reverse auctions, "Selling" for forward ones.
  const directions = browseGrid(page).getByRole('radiogroup', { name: 'Selling or buying' });
  const reverseAsked = page.waitForRequest(
    (request) => new URL(request.url()).searchParams.get('direction') === 'REVERSE',
  );
  await directions.getByRole('radio', { name: 'Buying' }).click();
  await reverseAsked;
  await expect(card).toBeVisible();

  await directions.getByRole('radio', { name: 'Selling' }).click();
  await expect(browseGrid(page).getByText('No auctions match your search')).toBeVisible();

  await browseGrid(page).getByRole('button', { name: 'Clear filters' }).click();
  await expect(browseGrid(page).getByRole('searchbox', { name: 'Search auctions' })).toHaveValue(
    '',
  );
  await expect(directions.getByRole('radio', { name: 'All' })).toBeChecked();
  await expect(browseGrid(page).locator('[data-slot="auction-card"]').first()).toBeVisible();
});

test('signing out on the page reads the list for a visitor: "Joined" is gone', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  // Someone of their own: signing out ends the session, and the seed's participants are shared.
  const dev = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName: 'Dev',
    lastName: 'Bidder',
  });
  const auction = await publishedAuctionWith(seed, seededAdministrator, { picture: false });
  await join(dev.session, auction.id);
  await browseAs(dev.session);

  await page.goto(ROUTES.home);
  await searchGridFor(page, auction.title);
  const card = cardOf(page, auction.title);
  await expect(ownStateOn(card)).toHaveText('Joined');

  await page.getByRole('navigation').locator('button:has([data-slot="user-avatar"])').click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();

  await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  await expect(card).toBeVisible();
  await expect(ownStateOn(card)).toHaveCount(0);
});

test('a card follows its auction from upcoming to live to gone, without a reload', async ({
  page,
  seed,
}) => {
  const auction = await seed.auctionAboutToRun();
  const readsWhileLive: number[] = [];
  let isLive = false;
  page.on('response', (answer) => {
    const url = new URL(answer.url());
    const isThisSearch = url.searchParams.get('phrases') === auction.title;
    if (isLive && url.pathname === VISIBLE && isThisSearch) readsWhileLive.push(Date.now());
  });

  await page.goto(ROUTES.home);
  await searchGridFor(page, auction.title);
  const card = cardOf(page, auction.title);

  await expect(statusOn(card)).toHaveText('Upcoming');
  await expect(card).toContainText('Starts in');

  // The backend's clock opens it; the page reads faster in the last minute before the start.
  await expect(statusOn(card)).toHaveAttribute('data-status', 'LIVE', { timeout: 30_000 });
  isLive = true;
  await expect(statusOn(card)).toHaveText('Live');
  await expect(card).toContainText('Closes in');
  await expect(card.getByRole('timer')).toHaveText(/^0m \d\ds$/);
  // The opening price stays on the card of a live auction.
  await expect(card.locator('[data-slot="money"]')).toHaveText('₹10,000.00');

  // It gets no offer and fails at its close: an ended auction is never listed.
  await expect(browseGrid(page).getByText('No auctions match your search')).toBeVisible({
    timeout: 40_000,
  });
  // Live for fifteen seconds and read every five: at least twice in that time.
  expect(readsWhileLive.length).toBeGreaterThanOrEqual(2);
});

test('the cards’ places show while the first answer is on its way, and a cut connection is said', async ({
  page,
}) => {
  const isList = (url: URL) => url.pathname === VISIBLE;
  // The real answer, held back for a moment.
  await page.route(isList, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });

  await page.goto(ROUTES.home);

  await expect(browseGrid(page).getByLabel('Loading auctions')).toBeVisible();
  await expect(browseGrid(page).locator('[data-slot="auction-card"]').first()).toBeVisible();
  await expect(browseGrid(page).getByLabel('Loading auctions')).toHaveCount(0);
  await page.unroute(isList);

  // No backend answers like this, so the connection is cut in the browser. With nothing read
  // before, the grid says what is wrong in place of the cards.
  await page.route(isList, (route) => route.abort());
  await page.reload();
  const problem = browseGrid(page)
    .getByRole('alert')
    .filter({ hasText: 'The server could not be reached' });
  await expect(problem).toBeVisible({ timeout: 30_000 });
  await expect(browseGrid(page).locator('[data-slot="auction-grid-count"]')).toHaveCount(0);

  await page.unroute(isList);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(browseGrid(page).locator('[data-slot="auction-card"]').first()).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the cards are one below the other and nothing is wider than the screen', async ({
    page,
    seed,
    seededAdministrator,
  }) => {
    const auction = await publishedAuctionWith(seed, seededAdministrator, {});

    await page.goto(ROUTES.home);
    await searchGridFor(page, auction.title);
    const card = cardOf(page, auction.title);
    await expect(card).toBeVisible();
    await searchGridFor(page, '');
    await expect(browseGrid(page).locator('[data-slot="auction-card"]').nth(1)).toBeVisible();

    const cards = browseGrid(page).locator('[data-slot="auction-card"]');
    const first = await cards.nth(0).boundingBox();
    const second = await cards.nth(1).boundingBox();
    expect(second!.x).toBe(first!.x);
    expect(second!.y).toBeGreaterThan(first!.y + first!.height - 1);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
