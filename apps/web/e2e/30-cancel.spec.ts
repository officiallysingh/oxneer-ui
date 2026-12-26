/**
 * Cancelling a published auction that has people in it, on the real backend, from the first click
 * to what is left afterwards: the auctioneer looks at who takes part, cancels with a reason, and
 * the view then says so, with the reason on its overview; everyone who takes part is emailed the reason; the
 * participant reads the auction as cancelled; the deposit that waited can no longer be confirmed;
 * and nothing of it is undone by a reload.
 *
 * The refusals of a cancellation and the dialog's own rules are in `30-cancel-delete.spec.ts`.
 */
import { getAuction, nameOf } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';
import { detailOf, stepOf } from './30-detail-page';
import { auctionToTakePeopleOutOf, DEPOSIT } from './30-people';
import { expect, test } from './support/fixtures';
import { inboxOf } from './support/mail';
import type { SeededUser } from './support/seed';

const REASON = 'The seller withdrew the item before the auction';

function badgeOf(page: Page): Locator {
  return page.locator('[data-slot="auction-status-line"] [data-slot="auction-status-badge"]');
}

/** A person in the list: a row on a desk, a card on a phone. */
function personShown(page: Page, user: SeededUser): Locator {
  return page
    .locator('tr, article')
    .filter({ hasText: `@${user.username}` })
    .filter({ visible: true });
}

/** The auction's status as the people who run it are told it. */
async function statusReadBy(auctioneer: SeededUser, auctionId: string) {
  return (await getAuction(auctioneer.session.api, auctionId, [])).data.status;
}

/** The name of the auction's status as a participant is told it, on the auction's own page. */
async function statusToldTo(participant: SeededUser, auctionId: string): Promise<string> {
  const { data, error } = await participant.session.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auctionId } },
  });
  if (error || !data?.status) throw new Error(`The auction was not read: ${JSON.stringify(error)}`);
  return nameOf(data.status.type);
}

test('a published auction with people in it is cancelled: the view says so, everyone is emailed the reason, and what waited can no longer be confirmed', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer, paid, worked, joined } = await auctionToTakePeopleOutOf(seed);
  const everyone = [paid, worked, joined];
  // Opened before the cancellation: each one's next mail is the one about it.
  const inboxes = everyone.map((person) => inboxOf(person.emailId));
  await browseAs(auctioneer.session);

  // ── Before: a published auction, three people, one deposit waiting ───────
  await page.goto(`${ROUTES.admin}/auctions/${auction.id}/view`);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'PUBLISHED');
  await page.getByRole('tab', { name: 'Participants' }).click();
  for (const person of everyone) await expect(personShown(page, person)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Invite people' }).filter({ visible: true }),
  ).toBeVisible();

  // ── The auctioneer cancels, with the title typed and a reason ────────────
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Cancel auction…' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('everyone invited or taking part is emailed your reason');
  const confirm = dialog.getByRole('button', { name: 'Cancel auction', exact: true });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/^Type .+ to confirm$/).fill(auction.title);
  await dialog.getByLabel('Reason').fill(REASON);
  await confirm.click();

  // ── After: the view says so without a reload, on the tab that was open ───
  await expect(dialog).toHaveCount(0);
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
  await expect(page.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  // The people stay on the record; nobody more is invited.
  for (const person of everyone) await expect(personShown(page, person)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Invite people' })).toHaveCount(0);

  // The overview says why.
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.locator('[data-slot="status-note"]')).toContainText(REASON);

  // The backend holds it, for the auctioneer and for a participant.
  const status = await statusReadBy(auctioneer, auction.id);
  expect(nameOf(status.type)).toBe('CANCELLED');
  expect(status.details).toMatchObject({ cause: 'MANUAL', reason: REASON });
  expect(await statusToldTo(paid, auction.id)).toBe('CANCELLED');

  // Everyone who takes part is emailed the reason.
  for (const inbox of inboxes) expect((await inbox.next()).text).toContain(REASON);

  // ── The deposit that waited is shown as it stands, and can't be confirmed ─
  await page.getByRole('tab', { name: 'Participants' }).click();
  await personShown(page, paid).click();
  const deposit = stepOf(page, DEPOSIT);
  await expect(deposit).toHaveAttribute('data-state', 'SUBMITTED');
  await expect(deposit.locator('[data-slot="step-review-closed"]')).toContainText('Not confirmed.');
  await expect(deposit.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await expect(deposit.locator('[data-slot="act-for-participant"]')).toHaveCount(0);

  // ── And a reload undoes nothing ──────────────────────────────────────────
  await page.reload();
  await expect(badgeOf(page)).toHaveAttribute('data-status', 'CANCELLED');
  await expect(stepOf(page, DEPOSIT).getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await detailOf(page).getByRole('button', { name: 'Close' }).click();
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.locator('[data-slot="status-note"]')).toContainText(REASON);
});
