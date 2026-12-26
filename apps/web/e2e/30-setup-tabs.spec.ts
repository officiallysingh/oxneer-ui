/**
 * The tabs "Item and price", "Rules" and "Dates and steps" of an auction's view on the real
 * backend: an open, a sealed and a clock auction, each written in the platform's own sentences
 * (the setup summary), a setup that is not complete, a viewer who may read only the rules, a read
 * that fails, and a phone.
 */
import { getSetupSummary, type AuctionSetupSummary } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { clockDraft, sealedDraft } from './30-setup';
import { expect, test } from './support/fixtures';
import type { SeededUser } from './support/seed';
import { seedRole, seedStaffUser } from './support/seed/users';

type SetupTab = 'item' | 'rules' | 'steps';

function viewOf(auctionId: string, tab: SetupTab): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=${tab}`;
}

/** A card of a setup tab: the list of what the platform says under one title. */
function section(page: Page, title: string): Locator {
  return page.getByRole('list', { name: title, exact: true });
}

/** A rule or a step, by the name it has in the setup. */
function entry(within: Locator, name: string): Locator {
  return within
    .locator('[data-slot="setup-entry"]')
    .filter({ has: within.page().getByRole('heading', { name, exact: true }) });
}

function notComplete(page: Page): Locator {
  return page.locator('[data-slot="setup-not-complete"]');
}

/** The sentences the backend's summary has for a screen of the setup. */
function sentencesOf(summary: AuctionSetupSummary, screen: string): string[] {
  return (summary.steps?.[screen]?.points ?? []).flatMap((point) => point.text ?? []);
}

async function summaryOf(auctioneer: SeededUser, auctionId: string): Promise<AuctionSetupSummary> {
  return getSetupSummary(auctioneer.session.api, auctionId);
}

async function overflowOf(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test('an open auction: the item, the rules and the steps are the platform’s own sentences', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await seed.auction('PUBLISHED');
  const summary = await summaryOf(auctioneer, auction.id);
  await browseAs(auctioneer.session);

  // Item and price: the listing itself, how the auction is filed, and the basics.
  await page.goto(viewOf(auction.id, 'item'));
  const item = page.locator('[data-slot="unit-item"]');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Phone for PUBLISHED lot');
  await expect(item).toContainText('Quantity 1');
  await expect(page.locator('[data-slot="item-tab"]')).toContainText('₹10,000');
  await expect(page.locator('[data-slot="item-tab"]')).toContainText(
    `${auction.title}, made by the seed`,
  );
  for (const sentence of sentencesOf(summary, 'BASICS_AND_UNIT')) {
    await expect(page.getByText(sentence, { exact: true })).toBeVisible();
  }
  await expect(section(page, 'Reserve price')).toContainText('No reserve price');
  // Published: the setup is complete and frozen, so nothing is said to be missing.
  await expect(notComplete(page)).toHaveCount(0);

  // Rules: how offers are made, with the price rule policy under its price progression policy.
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(page).toHaveURL(/tab=rules/);
  const offerRules = section(page, 'Offer rules');
  for (const sentence of sentencesOf(summary, 'OFFER_RULES').filter(
    // Read with its evaluations, the summary says a policy that is set up in full, not in a point.
    (one) => !one.startsWith('Steps of'),
  )) {
    await expect(offerRules.getByText(sentence, { exact: true })).toBeVisible();
  }
  const progression = entry(offerRules, 'Price progression policy');
  await expect(progression.locator('[data-slot="setup-entry-part"]')).toHaveCount(1);
  await expect(progression).toContainText('1. Steps');
  await expect(progression).toContainText('1 step = ₹100');
  await expect(progression).toContainText(/Applicable from .+ till .+/);
  await expect(section(page, 'Closing')).toContainText('No soft close');
  await expect(section(page, 'Participation')).toContainText('No minimum number of participants');
  await expect(entry(section(page, 'Award'), 'Winner Determination Policy')).toContainText(
    'Highest Bid wins and pays its own price',
  );

  // Dates and steps: the dates, the step before the auction with its terms, the winner's steps.
  await page.getByRole('tab', { name: 'Dates and steps' }).click();
  for (const sentence of sentencesOf(summary, 'SCHEDULE_AND_CLOSING').filter(
    (one) => one !== 'No soft close',
  )) {
    await expect(section(page, 'Dates').getByText(sentence, { exact: true })).toBeVisible();
  }
  const before = section(page, 'Before the auction');
  await expect(before).toContainText('Nobody enters once the auction has started');
  const terms = entry(before, 'Terms and Conditions');
  await expect(terms).toContainText('Mandatory');
  await expect(terms.locator('blockquote')).toHaveText('Offer only what you will pay.');
  await expect(section(page, 'After the auction')).toContainText(
    'The price is collected outside the platform',
  );
});

test('a sealed auction that is not complete: its policy in the platform’s words, and what is missing', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await sealedDraft(seed);
  const summary = await summaryOf(auctioneer, auction.id);
  const missing = Object.values(summary.steps ?? {}).flatMap((step) =>
    (step.missing ?? []).flatMap((finding) => finding.message ?? []),
  );
  expect(missing.length, 'the draft misses something').toBeGreaterThan(0);
  await browseAs(auctioneer.session);

  await page.goto(viewOf(auction.id, 'rules'));

  const offerRules = section(page, 'Offer rules');
  await expect(offerRules).toContainText('Sealed bids, opened together at the end');
  await expect(entry(offerRules, 'Sealed Offer Policy')).toContainText(
    'One sealed Bid per bidder, at or above ₹10000. It may be replaced once, by a higher Bid',
  );
  for (const sentence of missing) {
    await expect(notComplete(page).getByText(sentence, { exact: true })).toBeVisible();
  }

  // Without dates the tab has no card for them, and says how people get in.
  await page.getByRole('tab', { name: 'Dates and steps' }).click();
  await expect(section(page, 'Before the auction')).toContainText('Participants join directly');
  await expect(section(page, 'Dates')).toHaveCount(0);
  await expect(notComplete(page)).toBeVisible();
});

test('a clock auction: both sentences of the clock and its rule', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const auction = await clockDraft(seed);
  await browseAs(auctioneer.session);

  await page.goto(viewOf(auction.id, 'rules'));

  const offerRules = section(page, 'Offer rules');
  await expect(offerRules).toContainText(
    'The price falls on a clock, and the first bidder to accept it wins',
  );
  await expect(offerRules).toContainText('The price holds at the floor until the scheduled end');
  const clock = entry(offerRules, 'Clock');
  await expect(clock).toContainText('1. Clock rule 1');
  await expect(clock).toContainText(
    'Price decreases by ₹500 every 10 Minutes until the Floor price of ₹5000 is reached.',
  );

  // A first acceptance clock has no reserve price: the item tab has no card for one.
  await page.getByRole('tab', { name: 'Item and price' }).click();
  await expect(section(page, 'Basics')).toBeVisible();
  await expect(section(page, 'Reserve price')).toHaveCount(0);
});

test('who may read an auction and its rules gets the Rules tab, and nothing is refused', async ({
  page,
  browseAs,
  seededAdministrator,
  seed,
}) => {
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_rules_reader',
    label: 'Rules reader of a test',
    permissions: [P.auctions.read, P.auctionPolicies.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_rulesreader',
    firstName: 'Ruth',
    lastName: 'Rules',
    role,
  });
  const auction = await seed.auction('PUBLISHED');
  await browseAs(reader.session);
  const refusedToThePage: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });

  await page.goto(viewOf(auction.id, 'rules'));

  const tabs = page.getByRole('tablist', { name: 'Parts of the auction' }).getByRole('tab');
  await expect(tabs).toHaveCount(2);
  await expect(page.getByRole('tab', { name: 'Rules' })).toHaveAttribute('data-state', 'active');
  await expect(section(page, 'Offer rules')).toContainText(
    'Open bids, each must beat the standing price',
  );
  await expect(section(page, 'Award')).toContainText('Highest Bid wins and pays its own price');

  // A link to a tab this viewer may not read opens the overview.
  await page.goto(viewOf(auction.id, 'item'));
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('data-state', 'active');
  expect(refusedToThePage).toEqual([]);
});

test('the cards’ places show while the setup is read, and a read that fails offers to read again', async ({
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
  await page.route(`**/api/v1/auctions/${auction.id}/setup-summary`, async (route) => {
    await held;
    if (cut) return route.abort('connectionfailed');
    return route.continue();
  });

  await page.goto(viewOf(auction.id, 'rules'));

  await expect(page.getByRole('status', { name: 'Reading the setup' })).toBeVisible();
  letThrough();
  const problem = page.locator('[data-slot="problem-state"]');
  await expect(problem).toBeVisible({ timeout: 30_000 });
  // The header and the tabs stay: only the tab's own read failed.
  await expect(page.getByRole('tab', { name: 'Rules' })).toHaveAttribute('data-state', 'active');

  cut = false;
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(section(page, 'Offer rules')).toBeVisible();
  await expect(problem).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the three tabs fit the screen, cards one under the other', async ({
    page,
    browseAs,
    seed,
  }) => {
    const auctioneer = await seed.auctioneer();
    const auction = await sealedDraft(seed);
    await browseAs(auctioneer.session);

    for (const [tab, title] of [
      ['item', 'Basics'],
      ['rules', 'Offer rules'],
      ['steps', 'Before the auction'],
    ] as const) {
      await page.goto(viewOf(auction.id, tab));
      await expect(section(page, title)).toBeVisible();
      expect(await overflowOf(page), `the ${tab} tab is wider than the screen by`).toBe(0);
    }
  });
});
