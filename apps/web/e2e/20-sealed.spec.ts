/**
 * A sealed auction set up on the real backend: its sealed offer policy is set with the protocol
 * by the first save, read back, changed on its own, and the auction is published from the list
 * (brief B2, "Sealed: sealed offer policy"; setup.md, "Sealed").
 */
import { addPolicy, getSetupSummary, nameOf, type Auction } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  choice,
  held,
  openPublishDialog,
  openSetup,
  saveAndGoOn,
  schedule,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';

const editor = (page: Page): Locator =>
  page.getByRole('group', { name: 'Rules for sealed offers', exact: true });
const editRules = (page: Page): Locator =>
  page.getByRole('button', { name: 'Edit the rules for sealed offers' });

/** The policies the backend holds, by the names of their types. */
const typesHeldBy = (auction: Auction): string[] =>
  (auction.policies ?? []).map((policy) => nameOf(policy.type));

/** The sealed offer policy the backend holds: "2 true". */
function sealedOffersOf(auction: Auction): string | null {
  const policy = (auction.policies ?? []).find(
    (one) => nameOf(one.type) === 'SEALED_OFFER_POLICY',
  ) as { revisions?: number; improvingOnly?: boolean } | undefined;
  return policy ? `${policy.revisions} ${policy.improvingOnly}` : null;
}

test('a sealed auction is set on the screen with how its offers are replaced, read back, changed on its own, and published once a tie is broken', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);

  // A sealed auction takes no price rules: it asks how an offer is replaced.
  await choice(page, 'Mechanism', 'Sealed').click();
  await expect(page.getByRole('button', { name: 'Add a rule' })).toHaveCount(0);
  await expect(page.getByLabel('Replacements allowed')).toHaveValue('1');
  await expect(page.getByRole('switch', { name: 'Improving only' })).toBeChecked();
  await expect(page.getByText(/higher in this forward auction/)).toBeVisible();

  // Without a number nothing is sent.
  await page.getByLabel('Replacements allowed').fill('');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText('Give how many times an offer may be replaced: a whole number, 0 or more.'),
  ).toBeVisible();
  expect((await held(viewer, draft.id)).protocol ?? null).toBeNull();

  await page.getByLabel('Replacements allowed').fill('2');
  await expect(
    page.getByText(
      'One sealed offer each; it may be replaced 2 times, each time by a higher offer',
    ),
  ).toBeVisible();
  await saveAndGoOn(page);

  const saved = await held(viewer, draft.id);
  expect(nameOf(saved.protocol!.mechanism)).toBe('SEALED');
  expect(sealedOffersOf(saved)).toBe('2 true');
  expect(typesHeldBy(saved)).not.toContain('PRICE_PROGRESSION_POLICY');
  // Nothing of the offer rules is missing.
  expect((await getSetupSummary(viewer.api, draft.id)).steps?.OFFER_RULES?.missing ?? []).toEqual(
    [],
  );

  // Read back by the screen: the mechanism, and the policy in a line.
  await openSetup(page, draft.id, 2);
  await expect(choice(page, 'Mechanism', 'Sealed')).toBeChecked();
  await expect(
    page.getByText(
      'One sealed offer each; it may be replaced 2 times, each time by a higher offer',
    ),
  ).toBeVisible();
  await expect(page.getByRole('list', { name: 'Price rules' })).toHaveCount(0);

  // Changed on its own, under its own id.
  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('1');
  await editor(page).getByRole('switch', { name: 'Improving only' }).click();
  await editor(page).getByRole('button', { name: 'Save rules' }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByText('One sealed offer each; it may be replaced once')).toBeVisible();
  expect(sealedOffersOf(await held(viewer, draft.id))).toBe('1 false');

  // No replacement at all: the first offer is final.
  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('0');
  await expect(editor(page).getByRole('switch', { name: 'Improving only' })).toBeDisabled();
  await editor(page).getByRole('button', { name: 'Save rules' }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByText('One sealed offer each; it is final')).toBeVisible();
  expect(sealedOffersOf(await held(viewer, draft.id))).toMatch(/^0 /);

  // The wizard kept the auction's version through both changes: the protocol is saved without a question.
  await choice(page, 'Offer visibility', 'Rank').click();
  await saveAndGoOn(page);
  expect(nameOf((await held(viewer, draft.id)).protocol!.offerVisibility)).toBe('RANK');

  // Sealed offers can tie: the Award screen's choice is T20-19's, so the tie is broken here.
  await schedule(viewer, draft.id);
  await addPolicy(viewer.api, draft.id, {
    type: 'EARLIEST_OFFER_TIE_BREAKING_POLICY',
    name: 'Earliest offer wins a tie',
  });
  const dialog = await openPublishDialog(page, draft.title);
  await dialog.getByRole('radio', { name: 'Nobody enters once the auction has started' }).check();
  await dialog.getByRole('button', { name: 'Publish auction' }).click();
  await expect(page.getByText(`Published “${draft.title}”`)).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('PUBLISHED');

  // Published, its rules are shown and no longer changed.
  await openSetup(page, draft.id, 2);
  await expect(page.getByText('One sealed offer each; it is final')).toBeVisible();
  await expect(editRules(page)).toHaveCount(0);
});

test('a sealed offer policy changed elsewhere meanwhile is asked about by the wizard, not overwritten', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const viewer = auctioneer.session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 2);
  await choice(page, 'Mechanism', 'Sealed').click();
  await saveAndGoOn(page);
  await openSetup(page, draft.id, 2);
  await expect(editRules(page)).toBeVisible();

  // Another session changes the auction: the page's version is stale now.
  await schedule(viewer, draft.id);

  await editRules(page).click();
  await editor(page).getByLabel('Replacements allowed').fill('5');
  await editor(page).getByRole('button', { name: 'Save rules' }).click();

  await expect(
    page.getByRole('alertdialog', { name: 'Someone else changed this auction' }),
  ).toBeVisible();
  expect(sealedOffersOf(await held(viewer, draft.id))).toBe('1 true');
});
