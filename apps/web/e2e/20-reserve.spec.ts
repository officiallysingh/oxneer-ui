/**
 * The reserve price of an auction on the real backend: given with the create, then changed,
 * refused, removed and added again on the saved auction, each through the policy calls and each
 * read back (brief B1; setup.md, "The reserve price", "Later edits: policies and workflow steps").
 */
import { listPolicies, nameOf, type ReservePricePolicy } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  openSetup,
  pickListing,
  saveBasicsChange,
  saveNewAuction,
  seedListingWithStock,
  startNewAuction,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const reserveSwitch = (page: Page) => page.getByRole('switch');
const reserveAmount = (page: Page) => page.getByRole('spinbutton', { name: 'Reserve price' });
const whoSees = (page: Page, choice: string) =>
  page.getByRole('radiogroup', { name: 'Who sees the reserve' }).getByRole('radio', {
    name: new RegExp(`^${choice}`),
  });

/** The reserve price as the backend holds it: its id, how its margin is read, the margin, who sees it. */
async function savedReserveOf(viewer: ApiSession, auctionId: string) {
  // Asked for by its kind, the list holds reserve price policies only.
  const policies = await listPolicies(viewer.api, auctionId, 'RESERVE_PRICE_POLICY');
  const [reserve, ...more] = policies as ReservePricePolicy[];
  expect(more).toHaveLength(0);
  if (!reserve) return null;
  return {
    id: reserve.id,
    basis: nameOf(reserve.basis),
    value: reserve.value,
    visibility: nameOf(reserve.visibility),
  };
}

test('a reserve price is given with the create, then changed, refused, removed and added again, each read back', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const phones = await seedListingWithStock(seededAdministrator, 'Phones with a reserve', 2);
  await browseAs(auctioneer.session);

  // With the create: typed as a price, saved as its distance from the opening price.
  await startNewAuction(page, `Reserve ${uniqueName('auction')}`);
  await pickListing(page, phones.name);
  await page.locator('#openingPrice').fill('45000');
  await reserveSwitch(page).click();
  await reserveAmount(page).fill('50000');
  await whoSees(page, 'Shown').first().click();
  const auctionId = await saveNewAuction(page);

  const created = await savedReserveOf(auctioneer.session, auctionId);
  expect(created).toMatchObject({ basis: 'AMOUNT_BASED', value: 5000, visibility: 'VISIBLE' });

  // Read back by the screen as the price itself.
  await openSetup(page, auctionId, 1);
  await expect(reserveSwitch(page)).toBeChecked();
  await expect(reserveAmount(page)).toHaveValue('50000');
  await expect(whoSees(page, 'Shown').first()).toBeChecked();

  // Changed: another price, seen once met. The policy keeps its id.
  await reserveAmount(page).fill('52000.5');
  await whoSees(page, 'Shown once met').click();
  await saveBasicsChange(page);
  expect(await savedReserveOf(auctioneer.session, auctionId)).toEqual({
    id: created?.id,
    basis: 'AMOUNT_BASED',
    value: 7000.5,
    visibility: 'VISIBLE_ONCE_MET',
  });

  // The opening price alone changed: the typed reserve stands, so its margin follows.
  await openSetup(page, auctionId, 1);
  await expect(reserveAmount(page)).toHaveValue('52000.5');
  await page.locator('#openingPrice').fill('46000');
  await saveBasicsChange(page);
  expect((await savedReserveOf(auctioneer.session, auctionId))?.value).toBe(6000.5);

  // More decimals than the currency has: the backend's sentence at the amount, nothing saved.
  // It speaks of the margin that was sent, under the name the policy was saved with.
  await openSetup(page, auctionId, 1);
  await expect(reserveAmount(page)).toHaveValue('52000.5');
  await reserveAmount(page).fill('52000.005');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText(
      'The amount ₹6000.005 of Reserve price has more decimals than the currency allows (2)',
    ),
  ).toBeVisible();
  await expect(reserveAmount(page)).toBeFocused();
  expect((await savedReserveOf(auctioneer.session, auctionId))?.value).toBe(6000.5);

  // Switched off: the policy is removed.
  await reserveSwitch(page).click();
  await saveBasicsChange(page);
  expect(await savedReserveOf(auctioneer.session, auctionId)).toBeNull();
  await openSetup(page, auctionId, 1);
  await expect(reserveSwitch(page)).not.toBeChecked();
  // The switch's own label: the summary beside the screens says the same in the platform's words.
  await expect(
    page.getByRole('region', { name: 'The unit' }).getByText('No reserve price', { exact: true }),
  ).toBeVisible();

  // Switched on again on the saved auction: a policy of its own is added.
  await reserveSwitch(page).click();
  await reserveAmount(page).fill('47000');
  await saveBasicsChange(page);
  const added = await savedReserveOf(auctioneer.session, auctionId);
  expect(added).toMatchObject({ basis: 'AMOUNT_BASED', value: 1000, visibility: 'HIDDEN' });
  expect(added?.id).not.toBe(created?.id);
  await openSetup(page, auctionId, 1);
  await expect(reserveAmount(page)).toHaveValue('47000');
});

test('a purchase takes a maximum price below the starting price, saved as the same kind of margin', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const auctioneer = await seed.auctioneer();
  const laptops = await seedListingWithStock(seededAdministrator, 'Laptops to buy', 2);
  await browseAs(auctioneer.session);

  await startNewAuction(page, `Purchase ${uniqueName('auction')}`);
  await page.getByRole('radio', { name: /^Reverse/ }).click();
  await pickListing(page, laptops.name);
  await page.locator('#openingPrice').fill('90000');
  await reserveSwitch(page).click();
  const maximum = page.getByRole('spinbutton', { name: 'Maximum price' });

  // Above the starting price is on the wrong side: the screen says so before anything is sent.
  await maximum.fill('95000');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('The maximum price can’t be above the starting price.'),
  ).toBeVisible();

  await maximum.fill('80000.25');
  const auctionId = await saveNewAuction(page);
  expect(await savedReserveOf(auctioneer.session, auctionId)).toMatchObject({
    basis: 'AMOUNT_BASED',
    value: 9999.75,
    visibility: 'HIDDEN',
  });

  await openSetup(page, auctionId, 1);
  await expect(maximum).toHaveValue('80000.25');
});
