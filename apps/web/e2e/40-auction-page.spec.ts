/**
 * The auction page (K): what one auction is to the person who looks at it. Every state is made on
 * the real backend, by the seed and by the calls a participant and an auctioneer make.
 */
import { inviteParticipant } from '@oxneer/api';
import type { Page } from '@playwright/test';

import {
  acceptTerms,
  actionPanel,
  auctionGone,
  auctionPagePath,
  cancelAuction,
  join,
  revoke,
  stepRows,
} from './40-support';
import { expect, test } from './support/fixtures';
import { SEEDABLE_STATUSES, type SeedableStatus } from './support/seed';
import { seedParticipant } from './support/seed/users';

/** A participant of this spec's own: nobody else joins, is told or is revoked under their name. */
const newParticipant = (firstName: string) =>
  seedParticipant({ namePrefix: 'e2e_bidder', firstName, lastName: 'Visitor' });

/** What the page shows for one status: the panel in that state, or that the auction is not shown. */
type Shown = { panel: string; says: string } | 'gone';

async function expectShown(page: Page, auctionId: string, shown: Shown): Promise<void> {
  await page.goto(auctionPagePath(auctionId));
  if (shown === 'gone') {
    await expect(auctionGone(page)).toContainText('This auction is not open');
    await expect(actionPanel(page)).toHaveCount(0);
    return;
  }
  await expect(actionPanel(page)).toHaveAttribute('data-state', shown.panel);
  await expect(actionPanel(page)).toContainText(shown.says);
}

const ENTRY_CLOSED: Shown = {
  panel: 'ENTRY_CLOSED',
  says: 'This auction can no longer be entered',
};
const ended = (says: string): Shown => ({ panel: 'ENDED', says });
const won = (says: string): Shown => ({ panel: 'ENDED_AS_WINNER', says });
/** The seed's auction that fails is one nobody made an offer in. */
const FAILED_WITHOUT_OFFERS = ended('This auction ended without a winner' + 'No bid was made.');
const AWAITED: Shown = { panel: 'RESULT_AWAITED', says: 'The result is being confirmed' };

test.describe('one auction of each status', () => {
  // The ten auctions are made once for a worker; in one worker these tests share them.
  test.describe.configure({ mode: 'serial' });

  test('a visitor sees the two that are open, and is offered to sign in for the others', async ({
    page,
    seed,
  }) => {
    const auctions = await seed.auctionsToRead();
    const shownTo: Record<SeedableStatus, Shown> = {
      DRAFT: 'gone',
      SCHEDULED: 'gone',
      PUBLISHED: { panel: 'VISITOR', says: 'Sign in to join' },
      LIVE: ENTRY_CLOSED,
      CLOSED: 'gone',
      AWARDED: 'gone',
      SETTLED: 'gone',
      CANCELLED: 'gone',
      FAILED: 'gone',
      UNFULFILLED: 'gone',
    };

    for (const status of SEEDABLE_STATUSES) {
      await test.step(status, () => expectShown(page, auctions[status].id, shownTo[status]));
    }

    // An ended auction is shown to the people who took part: the page offers the way in.
    const signIn = auctionGone(page).getByRole('link', { name: 'Sign in' });
    await expect(signIn).toHaveAttribute(
      'href',
      `/sign-in?callbackUrl=${encodeURIComponent(auctionPagePath(auctions.UNFULFILLED.id))}`,
    );
  });

  test('a participant sees every auction they took part in, in the state it has for them', async ({
    page,
    seed,
    browseAs,
  }) => {
    const auctions = await seed.auctionsToRead();
    // The seed's first participant offers first and is outbid: they take part and do not win.
    const [outbid] = await seed.participants();
    await browseAs(outbid.session);
    const shownTo: Record<SeedableStatus, Shown> = {
      DRAFT: 'gone',
      SCHEDULED: 'gone',
      // The seed's participants join only what is to run.
      PUBLISHED: { panel: 'CAN_JOIN', says: 'Join auction' },
      LIVE: { panel: 'LIVE', says: 'you can bid' },
      CLOSED: AWAITED,
      AWARDED: ended('This auction has ended' + 'You did not win it.'),
      SETTLED: ended('This auction has ended' + 'You did not win it.'),
      // Cancelled before anyone joined: it concerns nobody.
      CANCELLED: 'gone',
      FAILED: FAILED_WITHOUT_OFFERS,
      // Which step the winner missed is told to the winner alone.
      UNFULFILLED: ended('The winner missed a deadline after the auction, so nobody was awarded.'),
    };

    for (const status of SEEDABLE_STATUSES) {
      await test.step(status, () => expectShown(page, auctions[status].id, shownTo[status]));
    }
    // Signed in already: there is nobody else to sign in as. Asked of an auction that is gone
    // for them, once that page stands: on any other there is no such page to find a link on.
    await page.goto(auctionPagePath(auctions.CANCELLED.id));
    await expect(auctionGone(page)).toContainText('This auction is not open');
    await expect(auctionGone(page).getByRole('link', { name: 'Sign in' })).toHaveCount(0);
  });

  test('the one the award went to reads that they won', async ({ page, seed, browseAs }) => {
    const auctions = await seed.auctionsToRead();
    const [, winner] = await seed.participants();
    await browseAs(winner.session);

    await expectShown(
      page,
      auctions.AWARDED.id,
      won('You won this auction' + 'The award is yours.'),
    );
    await expectShown(page, auctions.SETTLED.id, won('You won this auction' + 'Every step'));
    // Still to be decided: nobody has won.
    await expectShown(page, auctions.CLOSED.id, AWAITED);
    // An award that fell through, said to the one who lost it with the step they missed.
    await expectShown(
      page,
      auctions.UNFULFILLED.id,
      ended('The award is no longer yours' + 'You missed the deadline of “Winning amount”'),
    );
    await expectShown(page, auctions.FAILED.id, FAILED_WITHOUT_OFFERS);
  });

  test('someone who takes part in none of them sees the two that are open', async ({
    page,
    seed,
    browseAs,
  }) => {
    const auctions = await seed.auctionsToRead();
    const stranger = await newParticipant('Sana');
    await browseAs(stranger.session);
    const shownTo: Record<SeedableStatus, Shown> = {
      DRAFT: 'gone',
      SCHEDULED: 'gone',
      PUBLISHED: { panel: 'CAN_JOIN', says: 'Join auction' },
      LIVE: ENTRY_CLOSED,
      CLOSED: 'gone',
      AWARDED: 'gone',
      SETTLED: 'gone',
      CANCELLED: 'gone',
      FAILED: 'gone',
      UNFULFILLED: 'gone',
    };

    for (const status of SEEDABLE_STATUSES) {
      await test.step(status, () => expectShown(page, auctions[status].id, shownTo[status]));
    }
  });
});

test('a visitor reads the auction: what it is, its times, its price, its steps and how it works', async ({
  page,
  seed,
}) => {
  const auction = await seed.auction('PUBLISHED');
  let recordWasAsked = false;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/participants/me')) recordWasAsked = true;
  });

  await page.goto(auctionPagePath(auction.id));

  await expect(page.getByRole('heading', { level: 1, name: auction.title })).toBeVisible();
  // Which category the seed's listing has depends on what the shared database holds.
  await expect(page.getByText(/^Selling · \S.* · \S/)).toBeVisible();
  const panel = actionPanel(page);
  await expect(panel.locator('[data-slot="auction-status-badge"]')).toHaveText('Upcoming');
  await expect(panel).toContainText('Starts in');
  await expect(panel.getByRole('timer')).toHaveText(/^\d+m \d\ds$/);
  await expect(panel).toContainText('Opening bid');
  await expect(panel.locator('[data-slot="money"]')).toHaveText('₹10,000.00');
  await expect(panel.locator('[data-slot="date-time"]')).toHaveCount(2);

  // The steps are read by everyone, with nobody's progress on them.
  await expect(stepRows(page)).toHaveCount(1);
  await expect(stepRows(page).first()).toContainText('Terms and Conditions');
  await expect(stepRows(page).first()).toContainText('Required');
  await expect(stepRows(page).first()).not.toHaveAttribute('data-state');
  await expect(page.getByText('Sign in and join to start.')).toBeVisible();

  // Currency and zone are the auction's own settings; the visibilities are the protocol's.
  const facts = page.getByRole('region', { name: 'How this auction works' });
  await expect(facts).toContainText('INR');
  await expect(facts).toContainText('Asia/Kolkata');
  await expect(facts).toContainText('Alias and avatar only');
  await expect(facts).toContainText('Open offers, each beating the standing price');

  const signIn = panel.getByRole('link', { name: 'Sign in to join' });
  await expect(signIn).toHaveAttribute(
    'href',
    `/sign-in?callbackUrl=${encodeURIComponent(auctionPagePath(auction.id))}`,
  );
  // Nobody is signed in, so nobody's record is asked for.
  expect(recordWasAsked).toBe(false);
});

test('a participant joins, has a step to do, and is ready once it is done', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const participant = await newParticipant('Jaya');
  await browseAs(participant.session);

  await page.goto(auctionPagePath(auction.id));
  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');
  await expect(page.getByText('Join to start.')).toBeVisible();

  await panel.getByRole('button', { name: 'Join auction' }).click();

  // The record came with the join: the step is theirs to do now.
  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
  await expect(panel).toContainText('You take part in this auction');
  await expect(panel).toContainText('Complete the steps to make bids.');
  await expect(panel.getByRole('button', { name: 'Join auction' })).toHaveCount(0);
  await expect(stepRows(page).first()).toHaveAttribute('data-state', 'PENDING');
  await expect(stepRows(page).first()).toContainText('To do');

  await acceptTerms(participant.session, auction.id);
  await page.reload();

  await expect(panel).toHaveAttribute('data-state', 'READY');
  await expect(panel).toContainText('Ready to bid');
  await expect(stepRows(page).first()).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRows(page).first()).toContainText('Done');
});

test('someone only told about the auction is not registered: they are offered to join', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const { session: auctioneer } = await seed.auctioneer();
  const told = await newParticipant('Tara');
  // A notice of a public auction, which is no participation.
  await inviteParticipant(auctioneer.api, auction.id, { loginName: told.username });
  await browseAs(told.session);

  await page.goto(auctionPagePath(auction.id));

  // They have a record with the step in it, and still take no part.
  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'CAN_JOIN');
  await expect(panel).toContainText('The auctioneer told you about this auction');
  await expect(panel.getByRole('button', { name: 'Join auction' })).toBeVisible();
  await expect(panel).not.toContainText('You take part');
  await expect(stepRows(page).first()).not.toHaveAttribute('data-state');
  await expect(page.getByText('Join to start.')).toBeVisible();

  await panel.getByRole('button', { name: 'Join auction' }).click();
  await expect(panel).toHaveAttribute('data-state', 'STEPS_OPEN');
});

test('someone whose participation was revoked reads why, and is not offered to join', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const { session: auctioneer } = await seed.auctioneer();
  const revoked = await newParticipant('Ravi');
  const participantId = await join(revoked.session, auction.id);
  await revoke(auctioneer, auction.id, participantId, 'The registration could not be verified');
  await browseAs(revoked.session);

  await page.goto(auctionPagePath(auction.id));

  const panel = actionPanel(page);
  await expect(panel).toHaveAttribute('data-state', 'OUT');
  await expect(panel).toContainText('Your participation in this auction was revoked');
  await expect(panel).toContainText('The registration could not be verified');
  await expect(panel.getByRole('button')).toHaveCount(0);
  await expect(stepRows(page).first()).not.toHaveAttribute('data-state');
});

test('someone who joined an auction that is then cancelled still reads it, as ended', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const { session: auctioneer } = await seed.auctioneer();
  const participant = await newParticipant('Kiran');
  await join(participant.session, auction.id);
  await browseAs(participant.session);

  await page.goto(auctionPagePath(auction.id));
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'STEPS_OPEN');

  await cancelAuction(auctioneer, auction.id, 'The lot was withdrawn');
  await page.reload();

  await expect(actionPanel(page)).toHaveAttribute('data-state', 'ENDED');
  await expect(actionPanel(page).locator('[data-slot="auction-status-badge"]')).toHaveText(
    'Cancelled',
  );
  // The reason is the auctioneer's own, as they wrote it for the participants.
  await expect(actionPanel(page)).toContainText('This auction was cancelled');
  await expect(actionPanel(page)).toContainText('The lot was withdrawn');
  await expect(actionPanel(page).getByRole('button')).toHaveCount(0);
});

test('an account that may not take part reads the auction and is told so, with no refusal', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  let recordWasAsked = false;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/participants/me')) recordWasAsked = true;
  });

  await page.goto(auctionPagePath(auction.id));

  await expect(actionPanel(page)).toHaveAttribute('data-state', 'CANNOT_TAKE_PART');
  await expect(actionPanel(page)).toContainText('This account can’t take part in auctions');
  await expect(actionPanel(page).getByRole('button')).toHaveCount(0);
  // The record would be refused (403), and the app would take that for a page they may not open.
  expect(recordWasAsked).toBe(false);
  await expect(page.getByRole('heading', { level: 1, name: auction.title })).toBeVisible();
});

test('a visitor who watches an auction to its end is told that it has ended', async ({
  page,
  seed,
}) => {
  const auction = await seed.auctionAboutToRun();
  const readsAfterTheEnd: number[] = [];
  let hasEnded = false;
  page.on('response', (answer) => {
    const isThisAuction = new URL(answer.url()).pathname.endsWith(`${auction.id}/visible`);
    if (hasEnded && isThisAuction) readsAfterTheEnd.push(answer.status());
  });

  await page.goto(auctionPagePath(auction.id));
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'VISITOR');

  // Its entry closes at the start: from then on a visitor watches.
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'ENTRY_CLOSED', {
    timeout: 30_000,
  });
  await expect(actionPanel(page).getByRole('link', { name: 'Sign in to join' })).toHaveCount(0);

  // An ended auction is not shown to a visitor. The page showed it until now, so it knows.
  await expect(auctionGone(page)).toContainText('This auction has ended', { timeout: 40_000 });
  await expect(auctionGone(page).getByRole('link', { name: 'Sign in' })).toBeVisible();
  hasEnded = true;

  // Nothing is asked again of an auction the backend has stopped showing.
  await page.waitForTimeout(7_000);
  expect(readsAfterTheEnd).toEqual([]);
});

test('the page’s places show while it loads, and a cut connection is said', async ({
  page,
  seed,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const isThisAuction = (url: URL) => url.pathname.endsWith(`${auction.id}/visible`);
  // The real answer, held back for a moment.
  await page.route(isThisAuction, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });

  await page.goto(auctionPagePath(auction.id));

  await expect(page.getByLabel('Loading auction')).toBeVisible();
  await expect(actionPanel(page)).toBeVisible();
  await expect(page.getByLabel('Loading auction')).toHaveCount(0);
  await page.unroute(isThisAuction);

  // No backend answers like this, so the connection is cut in the browser.
  await page.route(isThisAuction, (route) => route.abort());
  await page.reload();
  const problem = page.getByRole('alert').filter({ hasText: 'The server could not be reached' });
  await expect(problem).toBeVisible({ timeout: 30_000 });
  await expect(actionPanel(page)).toHaveCount(0);

  await page.unroute(isThisAuction);
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'VISITOR');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the panel comes straight after the title and nothing is wider than the screen', async ({
    page,
    seed,
  }) => {
    const auction = await seed.auction('PUBLISHED');

    await page.goto(auctionPagePath(auction.id));
    await expect(actionPanel(page)).toBeVisible();

    const title = await page.getByRole('heading', { level: 1 }).boundingBox();
    const panel = await actionPanel(page).boundingBox();
    const steps = await page.locator('[data-slot="auction-steps"]').boundingBox();
    expect(panel!.y).toBeGreaterThan(title!.y);
    expect(steps!.y).toBeGreaterThan(panel!.y + panel!.height - 1);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
