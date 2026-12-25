/**
 * The choices of the setup's first screen on the real backend: each is what the backend's model
 * list answers, in its order and its words, and a list is read once while the app stays open
 * (setup.md, "Lists for dropdowns"; guide, "Model lists (dropdowns)").
 */
import {
  listChoices,
  listCurrencies,
  listRoundingModes,
  listTimeZones,
  type ChoiceList,
} from '@oxneer/api';

import { openSetup, railEntry } from './20-support';
import { expect, test } from './support/fixtures';

/** The choice groups of the Basics screen, each with the list it offers. */
const GROUPS: [string, ChoiceList][] = [
  ['Auction type', 'auctionTypes'],
  ['Direction', 'directions'],
  ['Who can join', 'accessibilities'],
  ['Unit type', 'unitTypes'],
];

test('the Basics screen offers what the model lists answer, read once', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  const api = auctioneer.session.api;
  const modelReads: string[] = [];
  page.on('request', (request) => {
    const [, list] = request.url().split('/auctions/model/');
    if (list) modelReads.push(list);
  });

  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);

  for (const [group, list] of GROUPS) {
    const labels = (await listChoices(api, list)).map((choice) => choice.label);
    await expect(page.getByRole('radiogroup', { name: group }).getByRole('radio')).toHaveText(
      labels,
    );
  }

  const currencies = await listCurrencies(api);
  await expect(page.locator('#currency option')).toHaveText(
    currencies.map((currency) => currency.label ?? ''),
  );
  const zones = await listTimeZones(api);
  await expect(page.locator('#timezone option')).toHaveText(
    zones.map((zone) => `${zone.label} (${zone.offset})`),
  );
  const roundingModes = await listRoundingModes(api, 'INR');
  const rounding = page.getByRole('radiogroup', { name: 'Rounding mode' });
  await expect(rounding.getByRole('radio')).toHaveCount(roundingModes.length);
  for (const mode of roundingModes) {
    await expect(rounding.getByRole('radio', { name: mode.label ?? '' })).toBeVisible();
  }

  // Another screen reads the lists of its own; the way back and a second visit ask for none again.
  await railEntry(page, 'Offer rules').click();
  await expect(
    page.getByRole('radiogroup', { name: 'Offer visibility' }).getByRole('radio'),
  ).toHaveCount((await listChoices(api, 'offerVisibilities')).length);
  await expect(
    page.getByRole('radiogroup', { name: 'How the others are shown' }).getByRole('radio'),
  ).toHaveCount((await listChoices(api, 'participantVisibilities')).length);
  const readsOnBothScreens = modelReads.length;
  await railEntry(page, 'Basics and unit').click();
  await expect(page.getByRole('radiogroup', { name: 'Direction' })).toBeVisible();
  await railEntry(page, 'Offer rules').click();
  await expect(page.getByRole('radiogroup', { name: 'Offer visibility' })).toBeVisible();
  expect(modelReads).toHaveLength(readsOnBothScreens);
  // Each list was asked for once.
  expect([...modelReads].sort()).toEqual([...new Set(modelReads)].sort());
});
