/**
 * The auctioneers of an auction on the real backend: who creates the auction is named to begin
 * with, a colleague is searched and named, the list is saved and read back, someone disabled or
 * deleted since is marked, and the backend's refusal of a person is said on the picker
 * (brief B1; setup.md, "The auctioneers"; auctioneer.md, "The auctioneers and their emails").
 */
import {
  deleteUser,
  getAuction,
  getUser,
  updateAuction,
  updateOwnProfile,
  updateUser,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Locator, Page } from '@playwright/test';

import { AUCTIONS, openSetup, seedColleague, type Colleague } from './20-support';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import { seedListing } from './support/seed/listings';
import { AUCTIONS_ADMIN_ROLE, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const SAVE = 'Save & continue';
const EDIT_PAGE = /\/admin\/auctions\/([0-9a-f]{24})\/edit\?step=2$/;

const search = (page: Page) => page.getByRole('combobox', { name: 'Auctioneers' });
const named = (page: Page) =>
  page.getByRole('list', { name: 'Auctioneers of this auction' }).getByRole('listitem');
const namedAs = (page: Page, person: { username: string }): Locator =>
  named(page).filter({ hasText: person.username });

async function name(page: Page, colleague: Colleague): Promise<void> {
  await search(page).fill(colleague.firstName);
  await page.getByRole('option', { name: new RegExp(colleague.firstName) }).click();
  await expect(namedAs(page, colleague)).toBeVisible();
}

async function namesOf(viewer: ApiSession, auctionId: string): Promise<string[]> {
  const { data: auction } = await getAuction(viewer.api, auctionId, []);
  return auction.settings?.auctioneers ?? [];
}

async function disable(administrator: ApiSession, colleague: Colleague): Promise<void> {
  const { etag } = await getUser(administrator.api, colleague.id);
  await updateUser(administrator.api, colleague.id, { enabled: false }, etag);
}

test('who creates an auction is named to begin with, a colleague is searched and named, and the list is saved and changed', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const colleague = await seedColleague(seededAdministrator);
  const listing = await seedListing(seededAdministrator, 'Phone with two auctioneers');
  const title = `Named ${uniqueName('auction')}`;
  await browseAs(auctioneer.session);

  await page.goto(`${AUCTIONS}/new`);
  // Preselected: the signed-in user is among those who can be named.
  await expect(named(page)).toHaveCount(1);
  await expect(namedAs(page, auctioneer)).toBeVisible();

  // The search offers who can be named, and marks who is named already.
  await search(page).fill(auctioneer.username);
  await expect(page.getByRole('option', { name: new RegExp(auctioneer.username) })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await name(page, colleague);
  await expect(namedAs(page, colleague)).toContainText(
    `${colleague.firstName} ${colleague.lastName}`,
  );

  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('combobox', { name: /Search listings/ }).fill(listing.name);
  await page.getByRole('option', { name: new RegExp(listing.name) }).click();
  await page.locator('#openingPrice').fill('12000');
  await page.getByRole('button', { name: SAVE }).click();

  await expect(page).toHaveURL(EDIT_PAGE, { timeout: 30_000 });
  const auctionId = EDIT_PAGE.exec(page.url())?.[1] ?? '';
  expect(await namesOf(auctioneer.session, auctionId)).toEqual(
    [auctioneer.username, colleague.username].sort(),
  );

  // Read back by the screen, as the accounts are now; then the colleague is taken out again.
  await openSetup(page, auctionId, 1);
  await expect(named(page)).toHaveCount(2);
  await expect(namedAs(page, colleague)).toContainText(colleague.firstName);
  await namedAs(page, colleague)
    .getByRole('button', { name: /^Remove / })
    .click();
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  expect(await namesOf(auctioneer.session, auctionId)).toEqual([auctioneer.username]);

  // Nobody named: the screen says so on the picker and sends nothing.
  await openSetup(page, auctionId, 1);
  await named(page)
    .getByRole('button', { name: /^Remove / })
    .click();
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByText(/Name at least one auctioneer/)).toBeVisible();
  await expect(search(page)).toBeFocused();
  expect(await namesOf(auctioneer.session, auctionId)).toEqual([auctioneer.username]);
});

test('someone disabled or deleted since is marked, stays while the list is left alone, and the backend’s refusal of a person is said on the picker', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const [disabledSince, deletedSince, disabledMeanwhile] = await Promise.all([
    seedColleague(seededAdministrator),
    seedColleague(seededAdministrator),
    seedColleague(seededAdministrator),
  ]);
  const auction = await seed.auction('DRAFT');
  const { etag } = await getAuction(auctioneer.session.api, auction.id, []);
  await updateAuction(
    auctioneer.session.api,
    auction.id,
    {
      settings: {
        auctioneers: [auctioneer.username, disabledSince.username, deletedSince.username],
      },
    },
    etag,
  );
  await disable(seededAdministrator, disabledSince);
  await deleteUser(seededAdministrator.api, deletedSince.id);
  await browseAs(auctioneer.session);

  await openSetup(page, auction.id, 1);
  await expect(named(page)).toHaveCount(3);
  await expect(namedAs(page, disabledSince)).toContainText('disabled, no longer emailed');
  await expect(namedAs(page, deletedSince)).toContainText('deleted, no longer emailed');
  await expect(namedAs(page, auctioneer)).not.toContainText('no longer emailed');

  // Neither can be named anew: the search does not offer them.
  await search(page).fill(disabledSince.firstName);
  await expect(page.getByText(/Nobody who can be named matches/)).toBeVisible();
  await search(page).fill('');

  // Another field changed: the list is not sent, so the save is taken with both still named.
  const title = `Renamed ${uniqueName('auction')}`;
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  const { data: renamed } = await getAuction(auctioneer.session.api, auction.id, []);
  expect(renamed.title).toBe(title);
  expect(renamed.settings?.auctioneers).toHaveLength(3);

  // A changed list is sent whole: the screen asks for the two to be removed first.
  await openSetup(page, auction.id, 1);
  await name(page, disabledMeanwhile);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByText(/^Remove .*can't be named\.$/)).toBeVisible();
  await namedAs(page, disabledSince)
    .getByRole('button', { name: /^Remove / })
    .click();
  await namedAs(page, deletedSince)
    .getByRole('button', { name: /^Remove / })
    .click();

  // The colleague just named is disabled before the save: the backend refuses, on the picker.
  await disable(seededAdministrator, disabledMeanwhile);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(
    page.getByText(
      `User ${disabledMeanwhile.username} is disabled and can't be named as an auctioneer`,
    ),
  ).toBeVisible();
  await expect(search(page)).toBeFocused();
  expect(await namesOf(auctioneer.session, auction.id)).toHaveLength(3);

  // Taken out, the rest is saved.
  await namedAs(page, disabledMeanwhile)
    .getByRole('button', { name: /^Remove / })
    .click();
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  expect(await namesOf(auctioneer.session, auction.id)).toEqual([auctioneer.username]);
});

test('the superadmin can never be named: nobody is preselected, and the screen asks for an auctioneer', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);

  await page.goto(`${AUCTIONS}/new`);
  await expect(search(page)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Auctioneers of this auction' })).toHaveCount(0);

  await search(page).fill('superadmin');
  await expect(page.getByText(/Nobody who can be named matches “superadmin”/)).toBeVisible();

  await page.getByLabel('Title', { exact: true }).fill('An auction of the superadmin');
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByText(/Name at least one auctioneer/)).toBeVisible();
});

test('a named person and a candidate are shown with their picture', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  // A user of this test's own: the picture stays on the account.
  const pictured = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_pictured',
    firstName: 'Pictured',
    lastName: 'Auctioneer',
    role: AUCTIONS_ADMIN_ROLE,
  });
  await updateOwnProfile(pictured.session.api, { profilePicture: ONE_DOT_PNG });
  await browseAs(pictured.session);

  await page.goto(`${AUCTIONS}/new`);
  const self = namedAs(page, pictured);
  await expect(self).toBeVisible();
  const picture = self.locator('[data-slot="picture"]');
  await expect(picture).toBeVisible();
  // The picture was really read from the backend, with the viewer's session.
  await expect
    .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);

  await search(page).fill(pictured.username);
  const offered = page.getByRole('option', { name: new RegExp(pictured.username) });
  await expect(offered.locator('[data-slot="picture"]')).toBeVisible();
});
