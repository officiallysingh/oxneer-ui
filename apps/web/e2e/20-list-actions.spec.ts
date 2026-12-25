/**
 * The row actions of the auctions list on the real backend: publish (with the answer to "until
 * when can people enter?" where the setup asks for it), cancel, delete and the way to the
 * schedule, each shown by the auction's status and the viewer's permission (ui-status A.2, A.3,
 * A.6, A.8 and S4).
 */
import { getAuction, isApiProblem } from '@oxneer/api';

import { P } from '@/lib/permissions';

import {
  findInList,
  openMenuOf,
  scheduledAuctionThatAsksNothing,
  scheduledAuctionWithoutOfferRules,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';

const UNTIL_SO_LONG_BEFORE = 'People can enter until so long before the scheduled close';

test('a scheduled auction is published from its row, once the auctioneer said until when people can enter', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await seed.auction('SCHEDULED');
  await findInList(page, auction.title, 'draft');

  await openMenuOf(page, auction.title);
  await page.getByRole('menuitem', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `Publish “${auction.title}”?` })).toBeVisible();

  // Nothing is chosen for the auctioneer, and nothing is published without the answer.
  const choices = dialog.getByRole('radio');
  await expect(choices).toHaveCount(3);
  for (const choice of await choices.all()) await expect(choice).not.toBeChecked();
  const publish = dialog.getByRole('button', { name: 'Publish auction' });
  await expect(publish).toBeDisabled();
  await expect(dialog.getByText(/its listings can never be changed again/)).toBeVisible();

  // A time longer than the auction runs (one hour) is refused at the field, in the platform's words.
  await dialog.getByRole('radio', { name: UNTIL_SO_LONG_BEFORE }).check();
  const lead = dialog.getByLabel(/^Time before the close/);
  await lead.fill('120');
  await publish.click();
  await expect(dialog.getByText(/but the Auction runs 1 Hour/)).toBeVisible();
  expect(await statusOf(auctioneer.session, auction.id)).toBe('SCHEDULED');

  await lead.fill('30');
  await publish.click();
  await expect(page.getByText(`Published “${auction.title}”`)).toBeVisible();
  await expect(dialog).toBeHidden();

  const { data: published } = await getAuction(auctioneer.session.api, auction.id, []);
  expect(Object.keys(published.status.type)).toEqual(['PUBLISHED']);
  expect(published.settings?.entryClose).toMatchObject({ lead: 'PT30M' });

  // It left the drafts: the list was read again, not patched by hand.
  await expect(page.getByRole('row').filter({ hasText: auction.title })).toHaveCount(0);
  const row = await findInList(page, auction.title, 'upcoming');
  await expect(row.locator('[data-slot="auction-status-badge"]')).toHaveText('Published');
});

test('an auction whose step is due before the start is published without the question', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await scheduledAuctionThatAsksNothing(seed);
  await findInList(page, auction.title, 'draft');

  await openMenuOf(page, auction.title);
  await page.getByRole('menuitem', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');
  const publish = dialog.getByRole('button', { name: 'Publish auction' });
  await expect(publish).toBeEnabled();
  await expect(dialog.getByRole('radio')).toHaveCount(0);

  await publish.click();
  await expect(page.getByText(`Published “${auction.title}”`)).toBeVisible();
  expect(await statusOf(auctioneer.session, auction.id)).toBe('PUBLISHED');
});

test('a scheduled auction with something missing is not published: the dialog says what, and leads to its screen', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await scheduledAuctionWithoutOfferRules(seed);
  await findInList(page, auction.title, 'draft');

  await openMenuOf(page, auction.title);
  await page.getByRole('menuitem', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');

  await expect(dialog.getByText('This auction can’t be published yet.')).toBeVisible();
  await expect(dialog.getByText('Choose how offers are made')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Publish auction' })).toHaveCount(0);

  await dialog.getByRole('link', { name: 'Offer rules' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/auctions/${auction.id}/edit\\?step=2$`));
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  expect(await statusOf(auctioneer.session, auction.id)).toBe('SCHEDULED');
});

test('a draft: publishing waits for its schedule, "Set schedule" opens the schedule, and it can be deleted', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  const auction = await seed.auction('DRAFT');
  await findInList(page, auction.title, 'draft');

  await openMenuOf(page, auction.title);
  const publish = page.getByRole('menuitem', { name: /^Publish auction…/ });
  await expect(publish).toHaveAttribute('aria-disabled', 'true');
  // The reason is part of the item for a screen reader, and a tooltip for the eye.
  await expect(publish).toContainText('Set its schedule first');
  await publish.hover();
  await expect(page.getByRole('tooltip')).toContainText('Set its schedule first');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('menuitem', { name: 'Set schedule' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/auctions/${auction.id}/edit\\?step=3$`));
  await expect(page.getByRole('heading', { name: 'Schedule and closing', level: 2 })).toBeVisible();

  await findInList(page, auction.title, 'draft');
  await openMenuOf(page, auction.title);
  await page.getByRole('menuitem', { name: 'Delete auction…' }).click();
  const confirmation = page.getByRole('alertdialog');
  const confirm = confirmation.getByRole('button', { name: 'Delete auction' });
  await expect(confirm).toBeDisabled();
  await confirmation.getByRole('textbox').fill(auction.title);
  await confirm.click();

  await expect(page.getByText(`Deleted “${auction.title}”`)).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: auction.title })).toHaveCount(0);
  const gone = await getAuction(auctioneer.session.api, auction.id, []).catch((problem) => problem);
  expect(isApiProblem(gone) && gone.code).toBe('auction-not-found');
});

for (const status of ['PUBLISHED', 'LIVE'] as const) {
  test(`a ${status} auction is cancelled from its row, with a reason`, async ({
    page,
    browseAs,
    seed,
  }) => {
    test.setTimeout(120_000);
    const auctioneer = await seed.auctioneer();
    await browseAs(auctioneer.session);
    const auction = await seed.auction(status);
    await findInList(page, auction.title, status === 'LIVE' ? 'live' : 'upcoming');

    await openMenuOf(page, auction.title);
    // Its setup is frozen: nothing to edit, nothing to delete.
    await expect(page.getByRole('menuitem')).toHaveText(['View details', 'Cancel auction…']);
    await page.getByRole('menuitem', { name: 'Cancel auction…' }).click();

    const confirmation = page.getByRole('alertdialog');
    const confirm = confirmation.getByRole('button', { name: 'Cancel auction' });
    await confirmation.getByLabel(/to confirm$/).fill(auction.title);
    await expect(confirm).toBeDisabled();
    await confirmation.getByLabel('Reason').fill('The item is no longer available');
    await confirm.click();

    await expect(page.getByText(`Cancelled “${auction.title}”`)).toBeVisible();
    expect(await statusOf(auctioneer.session, auction.id)).toBe('CANCELLED');
    const row = await findInList(page, auction.title, 'ended');
    await expect(row.locator('[data-slot="auction-status-badge"]')).toHaveText('Cancelled');
  });
}

test('someone who may only read auctions is offered the view of a row and nothing else', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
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
  const auction = await seed.auction('SCHEDULED');
  await browseAs(reader.session);

  await findInList(page, auction.title, 'draft');

  await expect(page.getByRole('button', { name: `Edit ${auction.title}` })).toHaveCount(0);
  await openMenuOf(page, auction.title);
  await expect(page.getByRole('menuitem')).toHaveText(['View details']);
});

test('the permission to cancel shows "Cancel" on a published auction, and only there', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_auctions_canceller',
    label: 'Auctions canceller of a test',
    permissions: [P.auctions.read, P.auctions.cancel],
  });
  const canceller = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_auctionscanceller',
    firstName: 'Cara',
    lastName: 'Canceller',
    role,
  });
  const scheduled = await seed.auction('SCHEDULED');
  const published = await seed.auction('PUBLISHED');
  await browseAs(canceller.session);

  await findInList(page, scheduled.title, 'draft');
  await openMenuOf(page, scheduled.title);
  await expect(page.getByRole('menuitem')).toHaveText(['View details']);

  await findInList(page, published.title, 'upcoming');
  await openMenuOf(page, published.title);
  await page.getByRole('menuitem', { name: 'Cancel auction…' }).click();
  const confirmation = page.getByRole('alertdialog');
  await confirmation.getByLabel(/to confirm$/).fill(published.title);
  await confirmation.getByLabel('Reason').fill('Cancelled by who may only cancel');
  await confirmation.getByRole('button', { name: 'Cancel auction' }).click();

  await expect(page.getByText(`Cancelled “${published.title}”`)).toBeVisible();
  expect(await statusOf(canceller.session, published.id)).toBe('CANCELLED');
});
