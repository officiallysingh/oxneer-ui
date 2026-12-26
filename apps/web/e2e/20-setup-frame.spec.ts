/**
 * The setup wizard's frame on the real backend: its navigator says of each screen what the
 * setup summary says, every change is sent with the auction's version (a colleague's change is
 * never overwritten), and a published auction opens read-only with the reason (brief B;
 * setup.md, "The screens" and "Delete, and what is frozen after publishing").
 */
import { getAuction, getSetupSummary, labelOf, nameOf, updateAuction } from '@oxneer/api';

import { AUCTIONS, openSetup, railEntry } from './20-support';
import { expect, test } from './support/fixtures';

const SAVE = 'Save & continue';

test('a draft: the navigator and each screen say what the setup summary says', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  const summary = await getSetupSummary(auctioneer.session.api, draft.id);
  const offerRules = summary.steps?.OFFER_RULES;
  const missingOnOfferRules = (offerRules?.missing ?? []).flatMap(
    (finding) => finding.message ?? [],
  );
  // The seed's draft has its basics and nothing of the offer rules or the schedule.
  expect(offerRules?.complete).toBe(false);
  expect(missingOnOfferRules.length).toBeGreaterThan(0);
  expect(summary.steps?.BASICS_AND_UNIT?.complete).toBe(true);

  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 2);

  await expect(page.getByRole('heading', { name: draft.title, level: 1 })).toBeVisible();
  await expect(page.locator('[data-slot="auction-status-badge"]')).toHaveAttribute(
    'data-status',
    'DRAFT',
  );
  await expect(railEntry(page, 'Basics and unit')).toContainText('Complete');
  await expect(railEntry(page, 'Offer rules')).toContainText('Not set');
  await expect(railEntry(page, 'Schedule and closing')).toContainText('Not set');
  await expect(railEntry(page, 'Review and publish')).toContainText('missing');
  await expect(page.locator('[data-slot="publish-status"]')).toContainText('missing');

  // The screen lists what the platform misses on it, in the platform's sentences.
  const findings = page.getByRole('region', { name: 'Findings on this screen' });
  for (const sentence of missingOnOfferRules) {
    await expect(findings.getByText(sentence, { exact: true })).toBeVisible();
  }
});

test('a scheduled auction opens with its saved values, ready to publish', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const { data: saved } = await getAuction(auctioneer.session.api, scheduled.id);

  await browseAs(auctioneer.session);
  await openSetup(page, scheduled.id, 1);

  for (const screen of [
    'Basics and unit',
    'Offer rules',
    'Schedule and closing',
    'Participation',
    'Award',
  ]) {
    await expect(railEntry(page, screen)).toContainText('Complete');
  }
  await expect(railEntry(page, 'Review and publish')).toContainText('Ready to publish');

  // Basics: the texts, and the settings the auction was created with.
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(scheduled.title);
  await expect(page.getByLabel('Description')).toHaveValue(saved.description ?? '');
  await expect(page.getByRole('combobox', { name: 'Currency' })).toContainText(
    saved.settings?.currency ?? 'no currency',
  );
  await expect(page.getByRole('combobox', { name: 'Time zone' })).toContainText('Kolkata');
  await expect(page.locator('#openingPrice')).toHaveValue(String(saved.unit?.openingPrice));

  // Offer rules: how offers are made is the auction's protocol, not a guess.
  await railEntry(page, 'Offer rules').getByRole('button').first().click();
  const protocol = saved.protocol && {
    offers: nameOf(saved.protocol.offerVisibility),
    others: nameOf(saved.protocol.participantVisibility),
  };
  expect(protocol).toEqual({ offers: 'FULL', others: 'ALIAS' });
  const chosen = (group: string, name: string) =>
    page
      .getByRole('radiogroup', { name: group })
      .getByRole('radio', { name: new RegExp(`^${name}`) });
  await expect(chosen('Mechanism', 'Open')).toBeChecked();
  await expect(chosen('Offer visibility', 'Full')).toBeChecked();
  await expect(chosen('How the others are shown', 'Alias')).toBeChecked();
  // Its price rules are shown as they are saved.
  await expect(
    page.getByRole('list', { name: 'Price rules' }).getByRole('listitem'),
  ).not.toHaveCount(0);
});

test('two people on one draft: the second save is refused, nothing is overwritten, and it goes through after the reload', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const api = auctioneer.session.api;
  const draft = await seed.auction('DRAFT');

  // A title and a description are each taken once, so each run writes its own.
  const theirDescription = `${draft.title}, described by the colleague`;
  const mine = `${draft.title}, renamed by me`;
  const mineAgain = `${draft.title}, renamed twice`;
  const theirs = `${draft.title}, renamed by the colleague`;

  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);
  const title = page.getByLabel('Title', { exact: true });
  await expect(title).toHaveValue(draft.title);

  // A colleague saves the description after this wizard read the auction.
  const opened = await getAuction(api, draft.id);
  await updateAuction(api, draft.id, { description: theirDescription }, opened.etag);

  await title.fill(mine);
  await page.getByRole('button', { name: SAVE }).click();
  const conflict = page.getByRole('alertdialog', { name: 'Someone else changed this auction' });
  await expect(conflict).toBeVisible();
  // The dialog says it; the refusal is not told a second time beside it.
  await expect(page.getByText(/changed after you opened it/)).toHaveCount(0);
  expect((await getAuction(api, draft.id)).data.title).toBe(draft.title);

  // Keeping what was typed: the newer version is taken, and the save goes through.
  await conflict.getByRole('button', { name: 'Reload and keep my changes' }).click();
  await expect(conflict).toBeHidden();
  await expect(title).toHaveValue(mine);
  // Under what was typed the form took what was read: the colleague's description shows.
  await expect(page.getByLabel('Description')).toHaveValue(theirDescription);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();

  const saved = await getAuction(api, draft.id);
  expect(saved.data.title).toBe(mine);
  // Only what this person changed was sent: the colleague's description stands.
  expect(saved.data.description).toBe(theirDescription);

  // The wizard's own save moved its version: the next one is not a conflict.
  await railEntry(page, 'Basics and unit').getByRole('button').first().click();
  await title.fill(mineAgain);
  await page.getByRole('button', { name: SAVE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  const again = await getAuction(api, draft.id);
  expect(again.data.title).toBe(mineAgain);

  // Discarding what was typed: the screen shows what is saved.
  await railEntry(page, 'Basics and unit').getByRole('button').first().click();
  await updateAuction(api, draft.id, { title: theirs }, again.etag);
  await title.fill('Mine, to be discarded');
  await page.getByRole('button', { name: SAVE }).click();
  await conflict.getByRole('button', { name: 'Discard my changes' }).click();
  await expect(conflict).toBeHidden();
  await expect(title).toHaveValue(theirs);
  expect((await getAuction(api, draft.id)).data.title).toBe(theirs);

  // Discarding on a later screen leaves the person on that screen.
  await railEntry(page, 'Offer rules').getByRole('button').first().click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  const current = await getAuction(api, draft.id);
  await updateAuction(api, draft.id, { title: `${theirs}, once more` }, current.etag);
  await page.getByLabel('One step').fill('250');
  // Held unsaved, the screen is marked on the rail.
  await expect(railEntry(page, 'Offer rules')).toContainText('Not saved');
  await page.getByRole('button', { name: SAVE }).click();
  await conflict.getByRole('button', { name: 'Discard my changes' }).click();
  await expect(conflict).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  await expect(page.getByLabel('One step')).not.toHaveValue('250');
  await expect(railEntry(page, 'Offer rules')).not.toContainText('Not saved');
});

test('a published auction opens read-only, with the reason and the way out', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const published = await seed.auction('PUBLISHED');

  await browseAs(auctioneer.session);
  await openSetup(page, published.id, 1);

  await expect(page.locator('[data-slot="auction-status-badge"]')).toHaveAttribute(
    'data-status',
    'PUBLISHED',
  );
  const frozenNotice = page.getByRole('status').filter({ hasText: 'setup is frozen' });
  await expect(frozenNotice.getByRole('paragraph')).toHaveText(
    'Published: setup is frozen. To change it, cancel the auction and set up a new one.',
  );
  // The auction goes on at its own page: a public one needs no invitations first.
  await expect(frozenNotice.getByRole('link', { name: 'Open the auction' })).toHaveAttribute(
    'href',
    `/admin/auctions/${published.id}/view`,
  );
  await expect(page.getByLabel('Title', { exact: true })).toBeDisabled();
  await expect(page.locator('#openingPrice')).toBeDisabled();
  await expect(page.getByRole('button', { name: SAVE })).toHaveCount(0);
  await expect(railEntry(page, 'Review and publish')).toContainText('Published');

  // Every setup screen, not only the first.
  await railEntry(page, 'Schedule and closing').getByRole('button').first().click();
  await expect(page.getByRole('status').filter({ hasText: 'setup is frozen' })).toBeVisible();
  await expect(page.getByRole('button', { name: SAVE })).toHaveCount(0);
});

test('the summary beside the screens says what the platform says of the saved auction', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const { data: auction } = await getAuction(auctioneer.session.api, scheduled.id);
  const summary = await getSetupSummary(auctioneer.session.api, scheduled.id);

  await browseAs(auctioneer.session);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSetup(page, scheduled.id, 3);

  // Each screen's sentences, word for word.
  const panel = page.locator('[data-slot="wizard-summary"]');
  for (const step of Object.values(summary.steps ?? {})) {
    const group = panel.getByRole('group', { name: step.name ?? '', exact: true });
    for (const point of step.points ?? []) {
      await expect(group.getByText(point.text ?? '', { exact: true })).toBeVisible();
    }
  }
  // The facts are the auction's own, in the platform's labels.
  const facts = panel.getByRole('list', { name: 'Auction facts' });
  await expect(
    facts.getByRole('listitem', { name: `Direction: ${labelOf(auction.direction!)}` }),
  ).toBeVisible();
  await expect(
    facts.getByRole('listitem', { name: `Mechanism: ${labelOf(auction.protocol!.mechanism)}` }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: scheduled.title, level: 1 })).toBeVisible();
});

test('a new auction nobody touched is left without a question; a typed one asks first', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  await page.goto(`${AUCTIONS}/new`);

  // The screen names the signed-in user itself: that is nothing the person has to save.
  await expect(
    page.getByRole('list', { name: 'Auctioneers of this auction' }).getByRole('listitem'),
  ).toHaveCount(1);
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);

  await page.getByLabel('Title', { exact: true }).fill('Typed and left');
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question.getByRole('heading', { name: 'Discard unsaved changes?' })).toBeVisible();
  await question.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Typed and left');

  // Untouched again, it is left at once.
  await page.goto(`${AUCTIONS}/new`);
  await expect(
    page.getByRole('list', { name: 'Auctioneers of this auction' }).getByRole('listitem'),
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/admin\/auctions(\?.*)?$/);
});
