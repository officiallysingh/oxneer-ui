/**
 * The History tab of an auction's view on the real backend: who changed what and when, for the
 * auction and for each of its parts, older changes on request, what the platform did by itself,
 * who may read it, a read that fails, and a phone.
 */
import { commitsIn, getAuction, listAuditLog, updateAuction, type AuditChange } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { auctionWithHistory, CANCELLED_BECAUSE, NEW_TERMS } from './30-history';
import { expect, test } from './support/fixtures';
import type { SeededUser } from './support/seed';
import { seedRole, seedStaffUser } from './support/seed/users';

function historyOf(auctionId: string): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=history`;
}

function entries(page: Page): Locator {
  return page.locator('[data-slot="history-entry"]');
}

/** A line of an entry, by what it is about. */
function line(within: Locator, label: string): Locator {
  return within
    .locator('[data-slot="history-line"]')
    .filter({ has: within.page().getByText(label, { exact: true }) });
}

async function choose(page: Page, name: string): Promise<void> {
  await page.getByRole('combobox', { name: 'History of' }).click();
  await page.getByRole('option', { name, exact: true }).click();
}

async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** Every save the backend recorded for the auction. Without a size it answers its default page of 16. */
async function allSavesOf(auctioneer: SeededUser, auctionId: string): Promise<AuditChange[]> {
  return listAuditLog(auctioneer.session.api, 'auction', auctionId, { page: 0, size: 100 });
}

/** Saves the auction `times` times, each a change of its title and a save of its own. */
async function renameRepeatedly(auctioneer: SeededUser, auctionId: string, times: number) {
  const { api } = auctioneer.session;
  let version: string | null = (await getAuction(api, auctionId, [])).etag;
  for (let count = 1; count <= times; count += 1) {
    if (!version) throw new Error(`The auction ${auctionId} has no version to change.`);
    const title = `Renamed ${count} ${auctionId}`;
    version = (await updateAuction(api, auctionId, { title }, version)).etag;
  }
}

test('the history says who changed what and when, the newest first, for the auction and for each part', async ({
  page,
  browseAs,
  seed,
}) => {
  const { auction, auctioneer } = await auctionWithHistory(seed);
  const recorded = await allSavesOf(auctioneer, auction.id);
  await browseAs(auctioneer.session);

  await page.goto(historyOf(auction.id));

  // One entry for each save the backend recorded.
  await expect(entries(page)).toHaveCount(commitsIn(recorded));
  // The newest is the cancellation: by whom, at the instant the backend names, with its reason.
  const cancelled = entries(page).first();
  await expect(cancelled).toContainText(`by ${auctioneer.username}`);
  const newest = recorded[0]?.commitMetadata.commitDateInstant ?? '';
  const shown = await cancelled.locator('time').first().getAttribute('datetime');
  expect(Date.parse(shown ?? '')).toBe(Date.parse(newest));
  await expect(line(cancelled, 'Status')).toContainText('Published');
  await expect(line(cancelled, 'Status')).toContainText('Cancelled');
  await expect(line(cancelled, 'Status · Details · Reason')).toContainText(CANCELLED_BECAUSE);

  // Further down: the soft close that was added, the title as it was renamed, and the creation.
  const tab = page.locator('[data-slot="history-tab"]');
  await expect(
    tab.locator('[data-slot="history-line"][data-kind="added"]', {
      hasText: 'Soft close policy',
    }),
  ).toHaveCount(1);
  await expect(line(tab, 'Title').filter({ hasText: auction.title })).toHaveCount(1);
  await expect(entries(page).last()).toContainText('Created');
  await expect(tab).toContainText('This is where the history begins.');

  // A changed step is listed under the step only: its terms before and after.
  await choose(page, 'Terms and Conditions');
  await expect(line(entries(page).first(), 'Terms text')).toContainText(NEW_TERMS);
  await expect(line(entries(page).first(), 'Terms text')).toContainText(
    'Offer only what you will pay.',
  );
  await expect(entries(page).last()).toContainText('Created');

  // A policy and the item have theirs.
  await choose(page, 'Soft Close Policy');
  await expect(line(entries(page).first(), 'Duration')).toContainText('5 minutes');
  await page.getByRole('combobox', { name: 'History of' }).click();
  await page.getByRole('group', { name: 'Item' }).getByRole('option').click();
  await expect(line(entries(page).first(), 'Opening price')).toContainText('10000');
});

test('older changes come on request, down to the creation', async ({ page, browseAs, seed }) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('DRAFT');
  await renameRepeatedly(auctioneer, auction.id, 22);
  const recorded = await allSavesOf(auctioneer, auction.id);
  const saves = commitsIn(recorded);
  expect(saves, 'more saves than one page holds').toBeGreaterThan(20);
  await browseAs(auctioneer.session);

  await page.goto(historyOf(auction.id));

  await expect(entries(page)).toHaveCount(20);
  await expect(line(entries(page).first(), 'Title')).toContainText('Renamed 22');
  await expect(page.getByText('This is where the history begins.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Show older changes' }).click();

  await expect(entries(page)).toHaveCount(saves);
  await expect(entries(page).last()).toContainText('Created');
  await expect(page.getByText('This is where the history begins.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show older changes' })).toHaveCount(0);
});

test('what the platform did by itself is marked: the start of a live auction', async ({
  page,
  browseAs,
  seed,
}) => {
  test.setTimeout(120_000);
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('LIVE');
  await browseAs(auctioneer.session);

  await page.goto(historyOf(auction.id));

  const started = entries(page).first();
  await expect(started).toContainText('By the platform');
  await expect(line(started, 'Status')).toContainText('Live');
  await expect(line(started, 'Stage 1 · Started at')).toBeVisible();
  // The publishing before it was a person's.
  await expect(entries(page).nth(1)).toContainText(`by ${auctioneer.username}`);
});

test('who may read only the auction’s own history gets it without a choice of parts, and nothing is refused', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_history_reader',
    label: 'History reader of a test',
    permissions: [P.auctions.read, P.auctions.audit],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_historyreader',
    firstName: 'Hema',
    lastName: 'History',
    role,
  });
  const auction = await seed.auction('PUBLISHED');
  await browseAs(reader.session);
  const refusedToThePage: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });

  await page.goto(historyOf(auction.id));

  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('data-state', 'active');
  await expect(page.getByRole('heading', { name: 'Changes of the auction' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'History of' })).toHaveCount(0);
  await expect(line(entries(page).first(), 'Status')).toContainText('Published');
  expect(refusedToThePage).toEqual([]);
});

test('the entries’ places show while the history is read, and a read that fails offers to read again', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('PUBLISHED');
  await browseAs(auctioneer.session);
  // No backend answers slowly or not at all on request: the one call is held, then cut.
  let letThrough: () => void = () => {};
  const held = new Promise<void>((resolve) => (letThrough = resolve));
  let cut = true;
  await page.route(`**/api/v1/auctions/${auction.id}/audit-logs*`, async (route) => {
    await held;
    if (cut) return route.abort('connectionfailed');
    return route.continue();
  });

  await page.goto(historyOf(auction.id));

  await expect(page.getByRole('status', { name: 'Reading the history' })).toBeVisible();
  letThrough();
  const problem = page.locator('[data-slot="problem-state"]');
  await expect(problem).toBeVisible({ timeout: 30_000 });

  cut = false;
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(entries(page).first()).toBeVisible();
  await expect(problem).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the history fits the screen, also the history of one step', async ({
    page,
    browseAs,
    seed,
  }) => {
    const { auction, auctioneer } = await auctionWithHistory(seed);
    await browseAs(auctioneer.session);

    await page.goto(historyOf(auction.id));

    await expect(entries(page).first()).toBeVisible();
    expect(await overflowOf(page), 'the history is wider than the screen by').toBe(0);
    await choose(page, 'Terms and Conditions');
    await expect(line(entries(page).first(), 'Terms text')).toContainText(NEW_TERMS);
    expect(await overflowOf(page), 'a step’s history is wider than the screen by').toBe(0);
  });
});
