/**
 * The Participation screen on the real backend (brief B4; setup.md, "Screen 4: Participation"):
 * the first save posts the minimum, the steps and the reminder leads together; afterwards the
 * minimum is a policy changed on its own, and the reminder leads are the screen's own setting.
 * An auction with a step deadline and no reminder shows what the setup summary finds.
 */
import { nameOf, setPreAuctionRules, type Auction } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import { SAVE_AND_CONTINUE, held, openSetup } from './20-support';
import { expect, test } from './support/fixtures';

const PARTICIPATION = 4;
const LEADS_MISSING = 'Steps have deadlines: say how long before them participants are reminded';

const minimumSection = (page: Page) => page.getByRole('region', { name: 'Minimum participants' });
const stepsSection = (page: Page) => page.getByRole('region', { name: 'Steps before the auction' });
const remindersSection = (page: Page) => page.getByRole('region', { name: 'Reminders' });
const findings = (page: Page) => page.getByRole('region', { name: 'Findings on this screen' });

/** Fills a length given in hours and minutes, in the group of that name. */
async function setLength(within: Page | Locator, name: string, hours: number, minutes = 0) {
  const group = within.getByRole('group', { name });
  await group.getByLabel('Hours').fill(String(hours));
  await group.getByLabel('Minutes').fill(String(minutes));
}

async function saveAndGoOnToAward(page: Page) {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Award', level: 2 })).toBeVisible();
}

/** "MINIMUM 4 PT1H", or null. */
function minimumOf(auction: Auction): string | null {
  const policy = (auction.policies ?? []).find(
    (one) => one.type && nameOf(one.type) === 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
  ) as { count?: number; preStartValidationDuration?: string } | undefined;
  return policy ? `MINIMUM ${policy.count} ${policy.preStartValidationDuration}` : null;
}

/** "TNC_FORM_STEP mandatory PT24H" for each step before the auction, in the platform's order. */
function stepsOf(auction: Auction): string[] {
  return (auction.workflow ?? [])
    .filter((step) => step.phase && nameOf(step.phase) === 'PRE_AUCTION')
    .sort((one, other) => (one.order ?? 0) - (other.order ?? 0))
    .map(
      (step) =>
        `${step.type ? nameOf(step.type) : ''} ${step.mandatory ? 'mandatory' : 'optional'} ${step.deadline ?? 'no deadline'}`,
    );
}

const leadsOf = (auction: Auction) => auction.settings?.reminderLeads?.preAuction ?? [];

test('the first save posts the minimum and the steps together; a step deadline without a reminder is found, and a reminder added afterwards answers it', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  // Nothing is asked for to begin with.
  await expect(page.getByRole('switch', { name: 'Minimum participants' })).not.toBeChecked();
  await expect(stepsSection(page).getByText('No steps: participants join directly.')).toBeVisible();
  await expect(remindersSection(page).getByText('No reminders.')).toBeVisible();

  // A minimum of 4, counted an hour before the start too.
  await page.getByRole('switch', { name: 'Minimum participants' }).click();
  await minimumSection(page).getByLabel('At least').fill('4');
  await setLength(page, 'Check also before the start', 1);
  await expect(
    minimumSection(page).getByText(
      'At least 4 participants, checked 1 hour before the start and again at the start',
    ),
  ).toBeVisible();

  // Terms, due a day before the start: without a text they do not join the list.
  await stepsSection(page).getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Terms and conditions' }).click();
  const terms = page.getByRole('group', { name: 'New step: Terms and conditions' });
  await terms.getByRole('button', { name: 'Add step' }).click();
  await expect(
    terms.getByText('Terms and conditions need a text or an uploaded file'),
  ).toBeVisible();
  await terms.locator('[contenteditable="true"]').click();
  await page.keyboard.type('Offers are binding.');
  await setLength(terms, 'Deadline', 24);
  await terms.getByRole('button', { name: 'Add step' }).click();
  await expect(
    stepsSection(page).getByText('Mandatory · due 24 hours before the start'),
  ).toBeVisible();

  // Bank details, optional, without a deadline of their own.
  await stepsSection(page).getByRole('button', { name: 'Add a step' }).click();
  await expect(page.getByRole('menuitem', { name: 'Terms and conditions' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Bank details' }).click();
  const bank = page.getByRole('group', { name: 'New step: Bank details' });
  await bank.getByRole('switch', { name: 'Mandatory' }).click();
  await bank.getByRole('button', { name: 'Add step' }).click();
  await expect(stepsSection(page).getByText('Optional · by the start')).toBeVisible();

  expect(stepsOf(await held(viewer, draft.id))).toEqual([]);
  await saveAndGoOnToAward(page);

  const saved = await held(viewer, draft.id);
  expect(minimumOf(saved)).toBe('MINIMUM 4 PT1H');
  expect(stepsOf(saved)).toEqual([
    'TNC_FORM_STEP mandatory PT24H',
    'BANK_DETAIL_FORM_STEP optional no deadline',
  ]);
  expect(saved.workflow?.[0]).toEqual(
    expect.objectContaining({
      name: 'Terms and conditions',
      tncText: '<p>Offers are binding.</p>',
    }),
  );
  expect(leadsOf(saved)).toEqual([]);

  // Read back on the screen, with what the platform finds: a deadline and no reminder.
  await openSetup(page, draft.id, PARTICIPATION);
  await expect(
    minimumSection(page).getByText(
      'At least 4 participants, checked 1 hour before the start and again at the start',
    ),
  ).toBeVisible();
  await expect(stepsSection(page).getByText('Terms and conditions')).toBeVisible();
  await expect(stepsSection(page).getByText('Optional · by the start')).toBeVisible();
  await expect(findings(page).getByText(LEADS_MISSING)).toBeVisible();

  // Two reminders, saved on their own.
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();
  await remindersSection(page).getByRole('button', { name: 'Add a reminder' }).click();
  await expect(
    remindersSection(page).getByRole('group', { name: 'Reminder 1' }).getByLabel('Hours'),
  ).toHaveValue('24');
  await setLength(page, 'Reminder 2', 2, 30);
  await saveAndGoOnToAward(page);

  const withLeads = await held(viewer, draft.id);
  expect(leadsOf(withLeads)).toEqual(['PT24H', 'PT2H30M']);
  // The minimum and the steps were not touched by it.
  expect(minimumOf(withLeads)).toBe('MINIMUM 4 PT1H');
  expect(stepsOf(withLeads)).toHaveLength(2);

  await openSetup(page, draft.id, PARTICIPATION);
  await expect(remindersSection(page).getByRole('group', { name: 'Reminder 2' })).toBeVisible();
  await expect(page.getByText(LEADS_MISSING)).toHaveCount(0);
});

test('the minimum participants of a set phase are changed on their own, removed, and added again; the reminders are turned off', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await setPreAuctionRules(viewer.api, draft.id, {
    policies: [
      {
        type: 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY',
        count: 4,
        preStartValidationDuration: 'PT1H',
      },
    ],
    reminderLeads: ['PT24H'],
  });
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  const minimum = minimumSection(page);
  const editor = page.getByRole('group', { name: 'Minimum participants' });
  await expect(page.getByRole('switch', { name: 'Minimum participants' })).toHaveCount(0);

  // Changed: 6, counted at the start only. Under five minutes is said in the editor first.
  await minimum.getByRole('button', { name: 'Edit the minimum participants' }).click();
  await expect(editor.getByLabel('At least')).toHaveValue('4');
  await editor.getByLabel('At least').fill('6');
  await setLength(editor, 'Check also before the start', 0, 4);
  await editor.getByRole('button', { name: 'Save minimum' }).click();
  await expect(
    editor.getByText(
      'Check the participants at the start (leave the time empty) or at least 5 minutes before it',
    ),
  ).toBeVisible();
  expect(minimumOf(await held(viewer, draft.id))).toBe('MINIMUM 4 PT1H');
  await setLength(editor, 'Check also before the start', 0, 0);
  await editor.getByRole('button', { name: 'Save minimum' }).click();
  await expect(editor).toHaveCount(0);
  await expect(minimum.getByText('At least 6 participants, checked at the start')).toBeVisible();
  expect(minimumOf(await held(viewer, draft.id))).toBe('MINIMUM 6 PT0S');

  // Removed, after a question. The phase still holds its reminder, so it stays set.
  await minimum.getByRole('button', { name: 'Remove the minimum participants' }).click();
  const question = page.getByRole('alertdialog', { name: 'Remove the minimum participants?' });
  await question.getByRole('button', { name: 'Remove minimum' }).click();
  await expect(minimum.getByText('No minimum number of participants.')).toBeVisible();
  expect(minimumOf(await held(viewer, draft.id))).toBeNull();

  // Added again.
  await minimum.getByRole('button', { name: 'Add a minimum' }).click();
  await editor.getByLabel('At least').fill('3');
  await setLength(editor, 'Check also before the start', 0, 30);
  await editor.getByRole('button', { name: 'Add minimum' }).click();
  await expect(editor).toHaveCount(0);
  await expect(
    minimum.getByText(
      'At least 3 participants, checked 30 minutes before the start and again at the start',
    ),
  ).toBeVisible();
  expect(minimumOf(await held(viewer, draft.id))).toBe('MINIMUM 3 PT30M');

  // The last reminder removed and saved: the reminders are off.
  await remindersSection(page).getByRole('button', { name: 'Remove reminder 1' }).click();
  await saveAndGoOnToAward(page);
  const after = await held(viewer, draft.id);
  expect(leadsOf(after)).toEqual([]);
  expect(minimumOf(after)).toBe('MINIMUM 3 PT30M');
});
