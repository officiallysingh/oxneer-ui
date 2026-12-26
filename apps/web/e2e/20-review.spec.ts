/**
 * "Review and publish" on the real backend: the setup as the platform's summary says it, screen
 * by screen, with what is missing and the warnings, the way to each screen, and the platform's
 * full descriptions of the rules and steps when they are asked for, and the publishing, after
 * which the wizard is read-only (brief B6; setup.md, "Screen 6: Review and publish (the setup
 * summary)" and "Publish").
 */
import {
  getAuction,
  getSetupSummary,
  nameOf,
  setOfferRules,
  type OfferRulesInput,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { choice, held, openSetup, scheduledAuctionThatAsksNothing, statusOf } from './20-support';
import { expect, test } from './support/fixtures';

const REVIEW = 6;
const OPEN_RULES = {
  protocol: { mechanism: 'OPEN', participantVisibility: 'ALIAS', offerVisibility: 'FULL' },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT0S',
        value: 500,
        steps: [1, 2, 5],
      },
    ],
  },
} as OfferRulesInput;

const ASK_TO_PUBLISH = 'Publish auction…';
const NOBODY_AFTER_THE_START = 'Nobody enters once the auction has started';

const part = (page: Page, name: string): Locator => page.getByRole('region', { name, exact: true });
const headline = (page: Page): Locator =>
  page.getByRole('status', { name: 'Whether the auction can be published' });
/** The texts of the summary's findings or points of one screen, as the backend words them. */
const textsOf = (entries: readonly { message?: string | null; text?: string | null }[] = []) =>
  entries.flatMap((entry) => entry.message ?? entry.text ?? []);

test('a draft is reviewed in the summary’s words: what each screen holds, what is missing, the warnings, and the way to the screen', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await setOfferRules(
    viewer.api,
    draft.id,
    OPEN_RULES,
    (await getAuction(viewer.api, draft.id, [])).etag,
  );
  const summary = await getSetupSummary(viewer.api, draft.id);
  const steps = summary.steps ?? {};
  // The seed's draft has no schedule: that is what stands in the way.
  expect(summary.publishable).toBe(false);
  const missingOnSchedule = textsOf(steps.SCHEDULE_AND_CLOSING?.missing ?? []);
  expect(missingOnSchedule.length).toBeGreaterThan(0);

  await browseAs(viewer);
  await openSetup(page, draft.id, REVIEW);

  await expect(headline(page)).toContainText(/missing before the auction can be published/);
  // Each screen says what the summary says of it, word for word.
  for (const text of textsOf(steps.BASICS_AND_UNIT?.points ?? [])) {
    await expect(part(page, 'Basics and unit').getByText(text, { exact: true })).toBeVisible();
  }
  for (const text of textsOf(steps.BASICS_AND_UNIT?.warnings ?? [])) {
    await expect(part(page, 'Basics and unit').getByText(text, { exact: true })).toBeVisible();
  }
  await expect(part(page, 'Offer rules').getByText(/^Complete/)).toBeVisible();
  await expect(
    part(page, 'Offer rules').getByRole('button', {
      name: 'Steps of ₹500 (1, 2 or 5 steps), until the close',
    }),
  ).toBeVisible();
  for (const text of missingOnSchedule) {
    await expect(part(page, 'Schedule and closing').getByText(text, { exact: true })).toBeVisible();
  }

  // The full descriptions: each rule and step in the platform's full words, in place of its line.
  await page.getByRole('switch', { name: 'Show full descriptions' }).click();
  await expect(
    part(page, 'Offer rules').getByText(
      'Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹500.',
    ),
  ).toBeVisible();
  await expect(
    part(page, 'Offer rules').getByText(/For example if Standing Price is/),
  ).toBeVisible();
  await expect(
    part(page, 'Offer rules').getByRole('button', {
      name: 'Steps of ₹500 (1, 2 or 5 steps), until the close',
    }),
  ).toHaveCount(0);
  await expect(
    part(page, 'Award').getByText('Highest Bid wins and pays its own price'),
  ).toBeVisible();
  await page.getByRole('switch', { name: 'Show full descriptions' }).click();
  await expect(
    part(page, 'Offer rules').getByRole('button', {
      name: 'Steps of ₹500 (1, 2 or 5 steps), until the close',
    }),
  ).toBeVisible();

  // A sentence about a rule, and each screen's button, lead to where it is edited.
  await part(page, 'Offer rules')
    .getByRole('button', { name: 'Steps of ₹500 (1, 2 or 5 steps), until the close' })
    .click();
  await expect(page.getByText(/^step 2 of 6$/i)).toBeVisible();
  await expect(choice(page, 'Mechanism', 'Open')).toBeChecked();
  await openSetup(page, draft.id, REVIEW);
  await page.getByRole('button', { name: 'Edit Schedule and closing' }).click();
  await expect(page.getByText(/^step 3 of 6$/i)).toBeVisible();
});

test('a published auction is reviewed as it was set up: frozen, with nothing left to do', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const published = await seed.auction('PUBLISHED');
  const summary = await getSetupSummary(viewer.api, published.id);

  await browseAs(viewer);
  await openSetup(page, published.id, REVIEW);

  await expect(headline(page)).toContainText(/setup is frozen/);
  for (const text of textsOf(summary.steps?.OFFER_RULES?.points ?? [])) {
    await expect(part(page, 'Offer rules').getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'View Award' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Award' })).toHaveCount(0);
  await expect(page.getByText('Missing', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Warnings', { exact: true })).toHaveCount(0);
});

test('a complete setup that is not published yet is said to be ready, with its warnings counted', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const scheduled = await seed.auction('SCHEDULED');
  const summary = await getSetupSummary(viewer.api, scheduled.id);
  expect(summary.publishable).toBe(true);
  const warnings = Object.values(summary.steps ?? {}).flatMap((step) => step.warnings ?? []);

  await browseAs(viewer);
  await openSetup(page, scheduled.id, REVIEW);

  await expect(headline(page)).toContainText('Ready to publish');
  await expect(headline(page)).toContainText(
    `Every screen is complete. ${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'} to check.`,
  );
  await expect(page.getByText('Missing', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Warnings', { exact: true })).toHaveCount(
    Object.values(summary.steps ?? {}).filter((step) => (step.warnings ?? []).length > 0).length,
  );
});

test('a complete setup is published from the review, and the wizard is read-only from then on', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const auction = await scheduledAuctionThatAsksNothing(seed);

  await browseAs(viewer);
  await openSetup(page, auction.id, REVIEW);
  await expect(headline(page)).toContainText('Ready to publish');

  await page.getByRole('button', { name: ASK_TO_PUBLISH }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `Publish “${auction.title}”?` })).toBeVisible();
  // This auction's one step is due before the start: there is nothing to ask.
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await expect(dialog.getByText(/its listings can never be changed again/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Publish auction' }).click();

  await expect(page.getByText(`Published “${auction.title}”`)).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(await statusOf(viewer, auction.id)).toBe('PUBLISHED');
  // The setup is over: publishing leads on to the auction's own page, where it is run.
  await expect(page).toHaveURL(new RegExp(`/admin/auctions/${auction.id}/view$`));
  await expect(page.getByRole('heading', { level: 1, name: auction.title })).toBeVisible();

  // Its setup, opened again, is frozen: nothing left to publish or to edit, no word of a change
  // made elsewhere, and the way back to the auction's page.
  await openSetup(page, auction.id, REVIEW);
  await expect(headline(page)).toContainText(/setup is frozen/);
  await expect(headline(page).getByRole('link', { name: 'Open the auction' })).toHaveAttribute(
    'href',
    `/admin/auctions/${auction.id}/view`,
  );
  await expect(page.locator('[data-slot="auction-status-badge"]')).toHaveAttribute(
    'data-status',
    'PUBLISHED',
  );
  await expect(page.getByRole('button', { name: ASK_TO_PUBLISH })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'View Offer rules' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Offer rules' })).toHaveCount(0);
  await expect(page.getByText(/changed (elsewhere|by someone else|since)/i)).toHaveCount(0);

  // A screen opened now only shows what was set up.
  await page.getByRole('button', { name: 'View Offer rules' }).click();
  await expect(page.getByText(/^step 2 of 6$/i)).toBeVisible();
  await expect(choice(page, 'Mechanism', 'Open')).toBeDisabled();
});

test('where the platform asks until when people can enter, the review’s dialog asks it and sends the answer', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const auction = await seed.auction('SCHEDULED');
  expect((await getSetupSummary(viewer.api, auction.id)).entryCloseRequired).toBe(true);

  await browseAs(viewer);
  await openSetup(page, auction.id, REVIEW);
  await page.getByRole('button', { name: ASK_TO_PUBLISH }).click();
  const dialog = page.getByRole('dialog');
  const publish = dialog.getByRole('button', { name: 'Publish auction' });

  // Nothing is chosen for the auctioneer, and nothing is published without the answer.
  await expect(dialog.getByRole('radio')).toHaveCount(3);
  await expect(publish).toBeDisabled();
  await dialog.getByRole('radio', { name: NOBODY_AFTER_THE_START }).check();
  await publish.click();

  await expect(page.getByText(`Published “${auction.title}”`)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/admin/auctions/${auction.id}/view$`));
  const published = await held(viewer, auction.id);
  expect(Object.keys(published.status.type)).toEqual(['PUBLISHED']);
  const entryClose = published.settings?.entryClose;
  expect(entryClose && nameOf(entryClose.type)).toBe('AT_START');
});

test('while something is missing the review offers no publishing, and says why', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  expect((await getSetupSummary(viewer.api, draft.id)).publishable).toBe(false);

  await browseAs(viewer);
  await openSetup(page, draft.id, REVIEW);

  await expect(headline(page)).toContainText(/missing before the auction can be published/);
  await expect(page.getByRole('button', { name: ASK_TO_PUBLISH })).toBeDisabled();
  await expect(page.getByText('Complete what is missing to publish.')).toBeVisible();
});
