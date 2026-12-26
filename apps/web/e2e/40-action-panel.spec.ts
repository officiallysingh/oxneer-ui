/**
 * The panel of the auction page (K.5, K.8): the price now while the auction takes offers, joining
 * a running auction that still takes entries, and each refusal of a join in its own words. The
 * auctions run on the real backend; a refusal is the backend's own answer to a click on a page
 * that had not yet heard what happened meanwhile.
 */
import {
  acceptTerms,
  actionPanel,
  auctionGone,
  auctionPagePath,
  cancelAuction,
  FALLING_CLOCK,
  join,
  liveAuctionStillOpen,
  liveAuctionWith,
  panelPrice,
  placeLowestOffer,
  revoke,
  SEALED_OFFERS,
  stepRows,
} from './40-support';
import { expect, test } from './support/fixtures';
import { statusOfSeeded } from './support/seed/auctions';
import { seedParticipant } from './support/seed/users';

/** A participant of this spec's own: nobody else joins or is revoked under their name. */
const newParticipant = (firstName: string) =>
  seedParticipant({ namePrefix: 'e2e_bidder', firstName, lastName: 'Latecomer' });

test('a running auction that still takes entries is joined, and its price follows the offers', async ({
  page,
  seed,
  browseAs,
}) => {
  test.setTimeout(90_000);
  const auction = await liveAuctionStillOpen(seed);
  const latecomer = await newParticipant('Lata');
  const panel = actionPanel(page);

  // A visitor reads the price now, and until when they can still join.
  await page.goto(auctionPagePath(auction.id));
  await expect(panel).toHaveAttribute('data-state', 'VISITOR');
  await expect(panel.locator('[data-slot="auction-status-badge"]')).toHaveText('Live');
  await expect(panelPrice(page)).toContainText('Standing bid');
  await expect(panelPrice(page)).toContainText('₹10,000.00');
  await expect(panel.getByRole('link', { name: 'Sign in to join' })).toBeVisible();
  await expect(panel.locator('[data-slot="late-entry"]')).toContainText('You can still join until');

  // Someone signed in joins it while it runs.
  await browseAs(latecomer.session);
  await page.goto(auctionPagePath(auction.id));
  await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');
  await expect(panel.locator('[data-slot="late-entry"]')).toContainText('You can still join until');
  await panel.getByRole('button', { name: 'Join auction' }).click();

  await expect(page.getByText('You’ve joined this auction')).toBeVisible();
  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  await expect(panel).toContainText('Complete the steps to make bids.');
  await expect(stepRows(page).first()).toHaveAttribute('data-state', 'PENDING');

  // With the step done they may bid, and the page says so at its next read of the record.
  await acceptTerms(latecomer.session, auction.id);
  await page.reload();
  await expect(panel).toHaveAttribute('data-state', 'LIVE');
  await expect(panel).toContainText('you can bid');

  // Their offer is the standing bid from then on; the page reads it without a reload.
  const offered = await placeLowestOffer(latecomer.session, auction.id);
  expect(offered).toBe(10_100);
  await expect(panelPrice(page)).toContainText('₹10,100.00', { timeout: 15_000 });
  await expect(panelPrice(page)).toContainText('Standing bid');
});

test('a clock shows its price now and what it moves to, and follows it', async ({ page, seed }) => {
  test.setTimeout(90_000);
  const auction = await liveAuctionWith(seed, FALLING_CLOCK);

  await page.goto(auctionPagePath(auction.id));

  const price = panelPrice(page);
  await expect(price).toHaveAttribute('data-kind', 'CLOCK');
  await expect(price).toContainText('Price now');
  await expect(price.locator('[data-slot="panel-next-price"]')).toContainText('Moves to');
  // The clock ticks every ten seconds; the page reads every three.
  await expect(price.locator('[data-slot="money"]').first()).toHaveText('₹9,900.00', {
    timeout: 30_000,
  });
  await expect(price.locator('[data-slot="panel-next-price"]')).toContainText('₹9,800.00');
});

test('a sealed auction that runs shows no price', async ({ page, seed }) => {
  test.setTimeout(90_000);
  const auction = await liveAuctionWith(seed, SEALED_OFFERS);

  await page.goto(auctionPagePath(auction.id));

  const price = panelPrice(page);
  await expect(price).toHaveAttribute('data-kind', 'SEALED');
  await expect(price).toContainText('Sealed bids');
  await expect(price).toContainText('No price is shown');
  await expect(price.locator('[data-slot="money"]')).toHaveCount(0);
  await expect(actionPanel(page)).toContainText('Closes in');
});

test.describe('a join the backend refuses', () => {
  test('of someone who joined meanwhile is news: the page shows their steps', async ({
    page,
    seed,
    browseAs,
  }) => {
    const auction = await seed.auction('PUBLISHED');
    const participant = await newParticipant('Uma');
    await browseAs(participant.session);
    await page.goto(auctionPagePath(auction.id));
    const panel = actionPanel(page);
    await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');

    // In another tab, as it were.
    await join(participant.session, auction.id);
    await panel.getByRole('button', { name: 'Join auction' }).click();

    await expect(page.getByText('You already take part in this auction.')).toBeVisible();
    await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  });

  test('of someone revoked meanwhile says so, and the page shows the reason', async ({
    page,
    seed,
    browseAs,
  }) => {
    const auction = await seed.auction('PUBLISHED');
    const { session: auctioneer } = await seed.auctioneer();
    const participant = await newParticipant('Vani');
    await browseAs(participant.session);
    await page.goto(auctionPagePath(auction.id));
    const panel = actionPanel(page);
    await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');

    const participantId = await join(participant.session, auction.id);
    await revoke(auctioneer, auction.id, participantId, 'The registration is not complete');
    await panel.getByRole('button', { name: 'Join auction' }).click();

    await expect(
      page.getByText('Your participation in this auction was revoked, so you can’t join it again.'),
    ).toBeVisible();
    await expect(panel).toHaveAttribute('data-state', 'OUT');
    await expect(panel).toContainText('The registration is not complete');
    await expect(panel.getByRole('button', { name: 'Join auction' })).toHaveCount(0);
  });

  test('of an auction cancelled meanwhile says that it can’t be joined now', async ({
    page,
    seed,
    browseAs,
  }) => {
    const auction = await seed.auction('PUBLISHED');
    const { session: auctioneer } = await seed.auctioneer();
    const participant = await newParticipant('Wasim');
    await browseAs(participant.session);
    await page.goto(auctionPagePath(auction.id));
    await expect(actionPanel(page)).toHaveAttribute('data-state', 'CAN_JOIN');

    await cancelAuction(auctioneer, auction.id, 'Withdrawn by the seller');
    await actionPanel(page).getByRole('button', { name: 'Join auction' }).click();

    await expect(
      page.getByText('This auction can’t be joined now: it has ended, or it is not open yet.'),
    ).toBeVisible();
    // A cancelled auction is not shown to someone who never took part; the page showed it until now.
    await expect(auctionGone(page)).toContainText('This auction has ended');
  });

  test('after the entry closed says so, and the page then shows when it closed', async ({
    page,
    seed,
    browseAs,
  }) => {
    test.setTimeout(90_000);
    const auction = await seed.auctionAboutToRun();
    const { session: auctioneer } = await seed.auctioneer();
    const participant = await newParticipant('Yash');
    await browseAs(participant.session);
    await page.goto(auctionPagePath(auction.id));
    const panel = actionPanel(page);
    await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');

    // No backend is this slow: the page's reads of the auction are held back in the browser, so
    // that it still shows the auction as it was before the start. The join itself is not held.
    let release: () => void = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    const isThisAuction = (url: URL) => url.pathname.endsWith(`${auction.id}/visible`);
    await page.route(isThisAuction, async (route) => {
      await released;
      await route.continue();
    });
    await expect
      .poll(() => statusOfSeeded(auctioneer, auction.id), { timeout: 40_000 })
      .toBe('LIVE');

    await panel.getByRole('button', { name: 'Join auction' }).click();

    await expect(
      page.getByText('This auction can no longer be entered: its entry has closed.'),
    ).toBeVisible();
    release();
    await expect(panel).toHaveAttribute('data-state', 'ENTRY_CLOSED', { timeout: 15_000 });
    await expect(panel).toContainText('Its entry closed at');
    await expect(panel.getByRole('button', { name: 'Join auction' })).toHaveCount(0);
  });
});
