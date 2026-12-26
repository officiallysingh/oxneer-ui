/**
 * Ending an auction from its view on the real backend: a published and a live auction are
 * cancelled with a reason, which the view then shows and the people invited are emailed; a draft
 * is deleted after its title is typed; and what happens when the backend refuses, because someone
 * else was first or the auction moved on.
 */
import { cancelAuction, getAuction, isApiProblem, nameOf, publishAuction } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import type { SeededAuction, SeededUser } from './support/seed';
import { seedPrivateAuctionWithInvitation } from './support/seed/invitations';

const AUCTIONS = `${ROUTES.admin}/auctions`;

function viewOf(auctionId: string): string {
  return `${AUCTIONS}/${auctionId}/view`;
}

function badgeOf(page: Page): Locator {
  return page.locator('[data-slot="auction-status-line"] [data-slot="auction-status-badge"]');
}

async function ask(page: Page, entry: 'Cancel auction…' | 'Delete auction…'): Promise<Locator> {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: entry }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

function reasonIn(dialog: Locator): Locator {
  return dialog.getByLabel('Reason');
}

function titleIn(dialog: Locator): Locator {
  return dialog.getByLabel(/^Type .+ to confirm$/);
}

function confirmIn(dialog: Locator, label: 'Cancel auction' | 'Delete auction'): Locator {
  return dialog.getByRole('button', { name: label, exact: true });
}

async function statusOf(auctioneer: SeededUser, auctionId: string) {
  return (await getAuction(auctioneer.session.api, auctionId, [])).data.status;
}

test('a published auction is cancelled with a reason, which the view shows and the invited person is emailed', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, invitee } = await seedPrivateAuctionWithInvitation(seed);
  const reason = 'The listed item is no longer available';
  // Opened after the invitation was mailed: the next mail is the one about the cancellation.
  const inbox = inboxOf(invitee.emailId);
  await browseAs(auctioneer.session);
  await page.goto(viewOf(auction.id));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');

  const dialog = await ask(page, 'Cancel auction…');
  // Before the start there is no warning about offers.
  await expect(dialog.locator('[data-slot="cancel-live-warning"]')).toHaveCount(0);
  await expect(dialog).toContainText('everyone invited or taking part is emailed your reason');
  const confirm = confirmIn(dialog, 'Cancel auction');
  await expect(confirm).toBeDisabled();

  // The title alone is not enough, and neither is a reason of four characters.
  await titleIn(dialog).fill(auction.title);
  await expect(confirm).toBeDisabled();
  await reasonIn(dialog).fill('Sold');
  await reasonIn(dialog).blur();
  await expect(dialog.getByText('A reason has 5 to 255 characters.')).toBeVisible();
  await expect(confirm).toBeDisabled();

  await reasonIn(dialog).fill(reason);
  await expect(dialog.getByText('A reason has 5 to 255 characters.')).toHaveCount(0);
  await confirm.click();

  await expect(dialog).toHaveCount(0);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
  await expect(page.locator('[data-slot="status-note"]')).toContainText(reason);
  // Nothing more can be done to it.
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);

  const status = await statusOf(auctioneer, auction.id);
  expect(nameOf(status.type)).toBe('CANCELLED');
  expect(status.details).toMatchObject({ cause: 'MANUAL', reason });
  const mail = await inbox.next();
  expect(mail.text).toContain(reason);
});

test('a live auction is cancelled after a warning about its offers, and its round is shown as cancelled', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('LIVE');
  const reason = 'The seller withdrew the item during the auction';
  await browseAs(auctioneer.session);
  await page.goto(viewOf(auction.id));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'LIVE');

  const dialog = await ask(page, 'Cancel auction…');
  await expect(dialog.locator('[data-slot="cancel-live-warning"]')).toHaveText(
    'This auction is live. The offers made so far stay as a record, and nobody wins.',
  );
  await titleIn(dialog).fill(auction.title);
  await reasonIn(dialog).fill(reason);
  await confirmIn(dialog, 'Cancel auction').click();

  await expect(dialog).toHaveCount(0);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
  await expect(page.locator('[data-slot="status-note"]')).toContainText(reason);
  // The round itself, not the status note above it: it no longer takes offers.
  const round = page.locator('[data-slot="round"]');
  await expect(round).toBeVisible();
  await expect(round).not.toContainText('Taking offers');
  await expect(round).toContainText('Cancelled');
  await expect(page.locator('[data-slot="auction-countdown"]')).toHaveCount(0);

  const status = await statusOf(auctioneer, auction.id);
  expect(nameOf(status.type)).toBe('CANCELLED');
  expect(status.details).toMatchObject({ cause: 'MANUAL', reason });
});

test('a draft is deleted once its title is typed, and the list opens', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await page.goto(viewOf(auction.id));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'DRAFT');

  const dialog = await ask(page, 'Delete auction…');
  const confirm = confirmIn(dialog, 'Delete auction');
  await expect(confirm).toBeDisabled();
  await titleIn(dialog).fill('Something else');
  await expect(confirm).toBeDisabled();
  await titleIn(dialog).fill(auction.title);
  await confirm.click();

  await expect(page).toHaveURL(new RegExp(`${AUCTIONS}(\\?.*)?$`));
  await expect(page.getByText(`Deleted “${auction.title}”`)).toBeVisible();
  const gone = await getAuction(auctioneer.session.api, auction.id, []).catch((problem) => problem);
  expect(isApiProblem(gone) && gone.status).toBe(404);
});

/** Fills the cancel dialog of an open view so that only the last click is left. */
async function readyToCancel(page: Page, auction: SeededAuction): Promise<Locator> {
  await page.goto(viewOf(auction.id));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');
  const dialog = await ask(page, 'Cancel auction…');
  await titleIn(dialog).fill(auction.title);
  await reasonIn(dialog).fill('The listed item is no longer available');
  return dialog;
}

test('cancelled by someone else at the last moment: the backend’s sentence is said and the view shows the new status', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('PUBLISHED');
  await browseAs(auctioneer.session);
  const dialog = await readyToCancel(page, auction);

  await cancelAuction(auctioneer.session.api, auction.id, 'A colleague was first');
  await confirmIn(dialog, 'Cancel auction').click();

  await expect(page.getByText('Auction is already cancelled')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
  // The reason shown is the one that was kept: the colleague's.
  await expect(page.locator('[data-slot="status-note"]')).toContainText('A colleague was first');
});

test('the auction moves on under the open dialog: the dialog says so and can only be closed', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('PUBLISHED');
  await browseAs(auctioneer.session);
  const dialog = await readyToCancel(page, auction);

  await cancelAuction(auctioneer.session.api, auction.id, 'A colleague was first');

  // The view reads the auction again by itself, every thirty seconds at the slowest.
  await expect(dialog.locator('[data-slot="cancel-no-longer"]')).toHaveText(
    'This auction is now Cancelled. It can no longer be cancelled.',
    { timeout: 45_000 },
  );
  await expect(confirmIn(dialog, 'Cancel auction')).toBeDisabled();
  await expect(reasonIn(dialog)).toBeDisabled();
  await dialog.getByRole('button', { name: 'Keep auction', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
});

test('published by someone else before the delete: it is refused in the backend’s sentence and the view stays, on the published auction', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('SCHEDULED');
  await browseAs(auctioneer.session);
  await page.goto(viewOf(auction.id));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'SCHEDULED');
  const dialog = await ask(page, 'Delete auction…');
  await titleIn(dialog).fill(auction.title);

  await publishAuction(auctioneer.session.api, auction.id, { type: 'AT_START' });
  await confirmIn(dialog, 'Delete auction').click();

  await expect(page.getByText('Auction update not allowed at this stage')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/auctions/${auction.id}/view`));
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');
  expect(nameOf((await statusOf(auctioneer, auction.id)).type)).toBe('PUBLISHED');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the cancel dialog fits the screen, with its warning and both buttons in reach', async ({
    page,
    browseAs,
    seed,
  }) => {
    const auctioneer = await seed.auctioneer();
    const auction = await seed.auction('LIVE');
    await browseAs(auctioneer.session);
    await page.goto(viewOf(auction.id));

    const dialog = await ask(page, 'Cancel auction…');

    await expect(dialog.locator('[data-slot="cancel-live-warning"]')).toBeVisible();
    const wider = await dialog.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(wider, 'the dialog’s content is wider than the dialog by').toBe(0);
    await expect(confirmIn(dialog, 'Cancel auction')).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Keep auction', exact: true })).toBeInViewport({
      ratio: 1,
    });
  });
});
