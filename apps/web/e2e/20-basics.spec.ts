/**
 * The setup's first screen on the real backend: a new auction is created with its settings,
 * tags and the time of its start email, each is changed later and read back, and a title
 * another auction has is said on the title field (brief B1; setup.md, "Screen 1").
 */
import { getAuction } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { AUCTIONS, openSetup } from './20-support';
import { expect, test } from './support/fixtures';
import { seedListing } from './support/seed/listings';

const SAVE = 'Save & continue';
const EDIT_PAGE = /\/admin\/auctions\/([0-9a-f]{24})\/edit\?step=2$/;

const tagsInput = (page: Page) => page.getByRole('textbox', { name: 'Tags' });
const shownTags = (page: Page) => page.locator('[data-slot="tag"]');

async function addTag(page: Page, tag: string): Promise<void> {
  await tagsInput(page).fill(tag);
  await tagsInput(page).press('Enter');
}

test('a new auction is created with its settings, tags and start email, and each is changed later', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const listing = await seedListing(seededAdministrator, 'Phone for a new auction');
  const title = `Made on screen ${uniqueName('auction')}`;
  await browseAs(auctioneer.session);

  // Create: the screen's first save.
  await page.goto(`${AUCTIONS}/new`);
  await page.getByLabel('Title', { exact: true }).fill(title);
  // No preset to start from: the backend has none yet, and the screen offers none before it.
  await expect(page.getByLabel('Start from')).toHaveCount(0);
  await page.getByLabel('Description').fill(`${title}, described`);
  await addTag(page, 'apple');
  await addTag(page, 'used phone');
  await page.getByLabel('“Auction starts” email').selectOption('BEFORE');
  await page.getByLabel('Minutes before the start').fill('10');
  await page.getByRole('combobox', { name: /Search listings/ }).fill(listing.name);
  await page.getByRole('option', { name: new RegExp(listing.name) }).click();
  await page.locator('#openingPrice').fill('12000');
  await page.getByRole('button', { name: SAVE }).click();

  // The auction exists and its setup goes on at its own address, on the next screen.
  await expect(page).toHaveURL(EDIT_PAGE, { timeout: 30_000 });
  const auctionId = EDIT_PAGE.exec(page.url())?.[1] ?? '';
  await expect(page.locator('[data-slot="auction-status-badge"]')).toHaveAttribute(
    'data-status',
    'DRAFT',
  );
  const { data: created } = await getAuction(auctioneer.session.api, auctionId, []);
  expect(created.title).toBe(title);
  expect(created.tags).toEqual(['apple', 'used phone']);
  expect(created.settings).toMatchObject({
    currency: 'INR',
    timeZone: 'Asia/Kolkata',
    roundingMode: 'HALF_UP',
    startEmailLead: 'PT10M',
    // Preselected by the picker: whoever creates the auction, when they can be named.
    auctioneers: [auctioneer.username],
  });

  // Later: each is changed on the saved auction.
  await openSetup(page, auctionId, 1);
  await expect(shownTags(page)).toHaveText(['apple', 'used phone']);
  await expect(page.getByLabel('Minutes before the start')).toHaveValue('10');
  await page.getByLabel('Currency').selectOption('USD');
  await page.getByLabel('Time zone').selectOption('UTC');
  await page.getByRole('radio', { name: /Always up/ }).click();
  await page.getByRole('button', { name: 'Remove the tag "apple"' }).click();
  await addTag(page, 'silver');
  await page.getByLabel('“Auction starts” email').selectOption('AT_START');
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();

  const { data: changed } = await getAuction(auctioneer.session.api, auctionId, []);
  expect(changed.tags).toEqual(['used phone', 'silver']);
  expect(changed.settings).toMatchObject({
    currency: 'USD',
    timeZone: 'UTC',
    roundingMode: 'UP',
    startEmailLead: 'PT0S',
  });

  // Read back by the screen, and the email turned off.
  await openSetup(page, auctionId, 1);
  await expect(page.getByLabel('Currency')).toHaveValue('USD');
  await expect(page.getByLabel('Time zone')).toHaveValue('UTC');
  await expect(page.getByRole('radio', { name: /Always up/ })).toBeChecked();
  await expect(shownTags(page)).toHaveText(['used phone', 'silver']);
  await expect(page.getByLabel('“Auction starts” email')).toHaveValue('AT_START');
  await page.getByLabel('“Auction starts” email').selectOption('OFF');
  await page.getByRole('button', { name: 'Remove the tag "silver"' }).click();
  await page.getByRole('button', { name: 'Remove the tag "used phone"' }).click();
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();

  const { data: without } = await getAuction(auctioneer.session.api, auctionId, []);
  expect(without.tags ?? []).toEqual([]);
  expect(without.settings?.startEmailLead ?? null).toBeNull();
});

test('a title another auction has is said on the title field, and nothing is saved', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  const other = await seed.auction('SCHEDULED');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);

  await page.getByLabel('Title', { exact: true }).fill(other.title);
  await page.getByRole('button', { name: SAVE }).click();

  const titleField = page.locator('div', { has: page.locator('> div > label[for="title"]') });
  await expect(titleField.getByText('An auction with this title already exists')).toBeVisible();
  // The cursor is in the field the person has to change.
  await expect(page.getByLabel('Title', { exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Basics and unit', level: 2 })).toBeVisible();
  const { data: read } = await getAuction(auctioneer.session.api, draft.id, []);
  expect(read.title).toBe(draft.title);

  // A title of its own is taken.
  const ownTitle = `${draft.title} renamed`;
  await page.getByLabel('Title', { exact: true }).fill(ownTitle);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  expect((await getAuction(auctioneer.session.api, draft.id, [])).data.title).toBe(ownTitle);
});

test('a saved description cannot be emptied: the screen says so before it sends anything', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);

  await page.getByLabel('Description').fill('');
  await page.getByRole('button', { name: SAVE }).click();

  await expect(
    page.getByText(
      'A description can be changed but not removed once it is saved. Put a text in again.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Basics and unit', level: 2 })).toBeVisible();
});
