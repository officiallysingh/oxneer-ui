/**
 * "Needs attention" above the auctions list, on the real backend: an auction whose start did
 * not run is listed with the platform's reason and sentence, is run or cancelled from there by
 * whoever may, and leaves the block once it is settled (auctioneer.md, "Auctions that need
 * attention"; brief A).
 */
import { listAuctionsNeedingAttention } from '@oxneer/api';
import type { Locator } from '@playwright/test';

import { P } from '@/lib/permissions';

import { AUCTIONS, auctionsWithOverdueStart, statusOf } from './20-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';

/**
 * The block shows three entries until it is asked for the others, and a database many runs
 * filled holds more: the entries of this test may be among those behind "Show all".
 */
async function showEveryEntry(block: Locator): Promise<void> {
  await expect(block).toBeVisible();
  const all = block.getByRole('button', { name: /^Show all \d+$/ });
  if (await all.isVisible()) await all.click();
}

test('an auction whose start did not run is listed, run now by the auctioneer, and cancelled; a reader gets no button', async ({
  page,
  context,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  // The platform lists a start as overdue two minutes after it.
  test.setTimeout(6 * 60_000);
  const auctioneer = await seed.auctioneer();
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_auctions_reader',
    label: 'Auctions reader of a test',
    permissions: [P.auctions.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_auctionsreader',
    firstName: 'Rhea',
    lastName: 'Reader',
    role,
  });
  const overdue = await auctionsWithOverdueStart(seed, seededAdministrator, 2);
  const [toRun, toCancel] = overdue.auctions;
  if (!toRun || !toCancel) throw new Error('The seed made no auctions.');

  try {
    // The backend's own list, before any screen is asked.
    const listed = async () =>
      (await listAuctionsNeedingAttention(auctioneer.session.api)).map((entry) => entry.auctionId);
    await expect
      .poll(listed, { timeout: 60_000 })
      .toEqual(expect.arrayContaining([toRun.id, toCancel.id]));

    const block = page.getByRole('region', { name: 'Needs attention' });
    const entryOf = (title: string) => block.getByRole('listitem').filter({ hasText: title });

    // Whoever may only read sees what waits, and can do nothing about it from here.
    await browseAs(reader.session);
    await page.goto(AUCTIONS);
    await showEveryEntry(block);
    await expect(entryOf(toRun.title).getByText('Start overdue')).toBeVisible();
    await expect(entryOf(toRun.title).getByText(/but has not started\.$/)).toBeVisible();
    await expect(entryOf(toRun.title).getByText(/^since \d{1,2} \w{3} \d{4}, /)).toBeVisible();
    await expect(entryOf(toRun.title).getByRole('button')).toHaveCount(0);

    await context.clearCookies();
    await browseAs(auctioneer.session);
    await page.goto(
      `${AUCTIONS}?${new URLSearchParams({ status: 'upcoming', phrases: toRun.title })}`,
    );
    // The row of the list carries the same reason.
    const row = page.getByRole('row').filter({ hasText: toRun.title });
    await expect(row.getByText('Start overdue')).toBeVisible();
    await showEveryEntry(block);

    // Running asks first, with the platform's sentence.
    await entryOf(toRun.title)
      .getByRole('button', { name: `Run “${toRun.title}” now` })
      .click();
    const question = page.getByRole('alertdialog');
    await expect(
      question.getByRole('heading', { name: `Run “${toRun.title}” now?` }),
    ).toBeVisible();
    await expect(question.getByText(/but has not started\.$/)).toBeVisible();
    await question.getByRole('button', { name: 'Run it now' }).click();

    await expect(page.getByText(`“${toRun.title}” is now Live`)).toBeVisible();
    expect(await statusOf(auctioneer.session, toRun.id)).toBe('LIVE');
    await expect(entryOf(toRun.title)).toHaveCount(0);
    // It left "Upcoming" too: the rows were read again.
    await expect(row).toHaveCount(0);

    await entryOf(toCancel.title)
      .getByRole('button', { name: `Cancel “${toCancel.title}”` })
      .click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByLabel(/to confirm$/).fill(toCancel.title);
    await confirmation.getByLabel('Reason').fill('Its start was missed');
    await confirmation.getByRole('button', { name: 'Cancel auction' }).click();

    await expect(page.getByText(`Cancelled “${toCancel.title}”`)).toBeVisible();
    expect(await statusOf(auctioneer.session, toCancel.id)).toBe('CANCELLED');
    await expect(entryOf(toCancel.title)).toHaveCount(0);
  } finally {
    await overdue.release();
  }
});
