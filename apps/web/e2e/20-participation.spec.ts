/**
 * The Participation screen on the real backend (brief B4; setup.md, "Screen 4: Participation"):
 * the first save posts the minimum, the steps and the reminder leads together; afterwards the
 * minimum is a policy changed on its own, and the reminder leads are the screen's own setting.
 * An auction with a step deadline and no reminder shows what the setup summary finds.
 */
import { nameOf, setPreAuctionRules, type Auction } from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  held,
  openSetup,
  platformDescription,
  platformLineOf,
  seedFormType,
  setLength,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

const PARTICIPATION = 4;
const LEADS_MISSING = 'Steps have deadlines: say how long before them participants are reminded';

const minimumSection = (page: Page) => page.getByRole('region', { name: 'Minimum participants' });
const stepsSection = (page: Page) => page.getByRole('region', { name: 'Steps before the auction' });
const remindersSection = (page: Page) => page.getByRole('region', { name: 'Reminders' });
const findings = (page: Page) => page.getByRole('region', { name: 'Findings on this screen' });

async function saveAndGoOnToAward(page: Page) {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Award', level: 2, exact: true })).toBeVisible();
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

/** The saved minimum in the platform's line, which its row shows as it is. */
const minimumLineOf = (viewer: ApiSession, auctionId: string) =>
  platformLineOf(viewer, auctionId, 'MINIMUM_PARTICIPANTS_REQUIREMENT_POLICY');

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
  // What the minimum comes to is said by the platform, from its preview.
  await expect(platformDescription(minimumSection(page))).toContainText(
    'Minimum 4 participants required to run the Auction',
  );
  await expect(platformDescription(minimumSection(page))).toContainText(
    'Number of participants would be validated 1 Hour before Auction start time and again at Auction start time. If found less than 4, then Auction would be cancelled',
  );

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
  // The step is said by the platform, with its deadline in words.
  await expect(platformDescription(terms)).toContainText(
    'Participants are required to accept the Terms and Conditions to join the Auction',
  );
  await expect(platformDescription(terms)).toContainText(
    'Accept the terms 1 Day before Auction Start Time',
  );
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
  // Each saved rule and step is said in the platform's line.
  const minimumLine = await minimumLineOf(viewer, draft.id);
  expect(minimumLine).toMatch(/4 participants/);
  await expect(minimumSection(page).getByText(minimumLine, { exact: true })).toBeVisible();
  await expect(stepsSection(page).getByText('Terms and conditions', { exact: true })).toBeVisible();
  await expect(
    stepsSection(page).getByText(await platformLineOf(viewer, draft.id, 'TNC_FORM_STEP'), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    stepsSection(page).getByText(await platformLineOf(viewer, draft.id, 'BANK_DETAIL_FORM_STEP'), {
      exact: true,
    }),
  ).toBeVisible();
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
  expect(minimumOf(await held(viewer, draft.id))).toBe('MINIMUM 6 PT0S');
  // The row says the changed minimum in the platform's line.
  const changedLine = await minimumLineOf(viewer, draft.id);
  expect(changedLine).toMatch(/6 participants/);
  await expect(minimum.getByText(changedLine, { exact: true })).toBeVisible();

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
  expect(minimumOf(await held(viewer, draft.id))).toBe('MINIMUM 3 PT30M');
  const addedLine = await minimumLineOf(viewer, draft.id);
  expect(addedLine).toMatch(/3 participants/);
  await expect(minimum.getByText(addedLine, { exact: true })).toBeVisible();

  // The last reminder removed and saved: the reminders are off.
  await remindersSection(page).getByRole('button', { name: 'Remove reminder 1' }).click();
  await saveAndGoOnToAward(page);
  const after = await held(viewer, draft.id);
  expect(leadsOf(after)).toEqual([]);
  expect(minimumOf(after)).toBe('MINIMUM 3 PT30M');
});

test('the steps of a set phase are changed one at a time: the terms take an uploaded document in place of their text, bank details are added, and a step is deleted after a question', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await setPreAuctionRules(viewer.api, draft.id, {
    steps: [
      {
        type: 'TNC_FORM_STEP',
        name: 'Terms of sale',
        description: 'Read them.',
        mandatory: true,
        tncText: '<p>Offers are binding.</p>',
        deadline: 'PT24H',
      },
    ],
    reminderLeads: ['PT2H'],
  });
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  const steps = stepsSection(page);
  // The step in the platform's line; only the participant accepts the terms, and the row says so.
  const termsLine = await platformLineOf(viewer, draft.id, 'TNC_FORM_STEP');
  await expect(steps.getByRole('listitem')).toContainText('Terms of sale');
  await expect(steps.getByRole('listitem')).toContainText(
    `Terms and conditions · ${termsLine} · Only the participant can complete it`,
  );
  // No call moves a step, so nothing offers to.
  await expect(steps.locator('[draggable="true"]')).toHaveCount(0);
  await expect(steps.getByRole('button', { name: /move|drag|reorder/i })).toHaveCount(0);

  // The terms, now as a document: uploaded when it is picked, the step's own once it is saved.
  await steps.getByRole('button', { name: 'Edit Terms of sale' }).click();
  const editor = page.getByRole('group', { name: 'Step: Terms of sale' });
  await editor.getByRole('radio', { name: 'Uploaded document' }).click();
  await editor.getByRole('button', { name: 'Save step' }).click();
  await expect(
    editor.getByText('Terms and conditions need a text or an uploaded file'),
  ).toBeVisible();
  await editor.locator('input[type="file"]').setInputFiles({
    name: 'terms-of-sale.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Offers are binding.\n'),
  });
  await expect(editor.getByText('terms-of-sale.txt')).toBeVisible();
  await expect(editor.getByRole('link', { name: 'Download terms-of-sale.txt' })).toBeVisible();
  await setLength(editor, 'Deadline', 48);
  await editor.getByRole('button', { name: 'Save step' }).click();
  await expect(editor).toHaveCount(0);
  // The row says the changed step in the platform's line, never the one of before.
  const termsLineChanged = await platformLineOf(viewer, draft.id, 'TNC_FORM_STEP');
  expect(termsLineChanged).not.toBe(termsLine);
  await expect(steps.getByText(termsLineChanged, { exact: true })).toBeVisible();
  await expect(steps.getByText(termsLine, { exact: true })).toHaveCount(0);

  const withDocument = (await held(viewer, draft.id)).workflow?.[0] as {
    tncText?: string | null;
    tncBlobId?: string | null;
    deadline?: string;
  };
  expect(withDocument.tncText ?? null).toBeNull();
  expect(withDocument.tncBlobId).toBeTruthy();
  expect(withDocument.deadline).toBe('PT48H');

  // Opened again, the step shows the document it holds.
  await steps.getByRole('button', { name: 'Edit Terms of sale' }).click();
  await expect(editor.getByRole('radio', { name: 'Uploaded document' })).toBeChecked();
  await expect(editor.getByText('terms-of-sale.txt')).toBeVisible();
  await editor.getByRole('button', { name: 'Cancel' }).click();

  // One more step: the terms are there, so only bank details are offered.
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await expect(page.getByRole('menuitem', { name: 'Terms and conditions' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Bank details' }).click();
  const added = page.getByRole('group', { name: 'New step: Bank details' });
  await added.getByRole('switch', { name: 'Mandatory' }).click();
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(added).toHaveCount(0);
  await expect(steps.getByRole('listitem')).toHaveCount(2);
  expect(stepsOf(await held(viewer, draft.id))).toEqual([
    'TNC_FORM_STEP mandatory PT48H',
    'BANK_DETAIL_FORM_STEP optional no deadline',
  ]);
  // Both kinds are there once: what is left to add are the forms.
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await expect(page.getByRole('menuitem', { name: 'Custom form' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Terms and conditions' })).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'Bank details' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // The terms deleted, after a question that says what goes with them.
  await steps.getByRole('button', { name: 'Delete Terms of sale' }).click();
  const question = page.getByRole('alertdialog', { name: 'Delete the step “Terms of sale”?' });
  await expect(question.getByText('Its uploaded document is deleted with it.')).toBeVisible();
  await question.getByRole('button', { name: 'Delete step' }).click();
  await expect(steps.getByRole('listitem')).toHaveCount(1);
  expect(stepsOf(await held(viewer, draft.id))).toEqual([
    'BANK_DETAIL_FORM_STEP optional no deadline',
  ]);
});

test('terms given as a document go with the first save of the phase', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  await stepsSection(page).getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Terms and conditions' }).click();
  const terms = page.getByRole('group', { name: 'New step: Terms and conditions' });
  await terms.getByRole('radio', { name: 'Uploaded document' }).click();
  await terms.locator('input[type="file"]').setInputFiles({
    name: 'terms.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Offers are binding.\n'),
  });
  // Stored: the document is offered for download. Until then the step can't be added.
  await expect(terms.getByRole('link', { name: 'Download terms.txt' })).toBeVisible();
  await terms.getByRole('button', { name: 'Add step' }).click();
  await expect(stepsSection(page).getByRole('listitem')).toHaveCount(1);
  await saveAndGoOnToAward(page);

  const saved = (await held(viewer, draft.id)).workflow?.[0] as {
    tncText?: string | null;
    tncBlobId?: string | null;
    participantOnly?: boolean;
  };
  expect(saved.tncBlobId).toBeTruthy();
  expect(saved.tncText ?? null).toBeNull();
  expect(saved.participantOnly).toBe(true);
});

/** "PARTICIPATION_FORM_STEP revision 1 manual", for each step that asks for the form. */
function formStepsOf(auction: Auction, typeId: string): string[] {
  type FormStep = { typeId?: string; revision?: number; manualApproval?: boolean };
  return (auction.workflow ?? [])
    .filter((step) => (step as FormStep).typeId === typeId)
    .sort((one, other) => (one.order ?? 0) - (other.order ?? 0))
    .map((step) => {
      const form = step as FormStep;
      const approval =
        form.manualApproval === undefined ? '' : form.manualApproval ? ' manual' : ' automatic';
      return `${step.type ? nameOf(step.type) : ''} revision ${form.revision}${approval}`;
    });
}

async function pick(page: Page, within: Locator, field: string, option: string | RegExp) {
  await within.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option }).click();
}

test('a participation form takes a form made under Metadata with its latest version, keeps that version when the form changes, takes the newer one when it is picked, and still names a form deleted since', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  const occupation = { name: 'occupation', label: 'Occupation', dataType: 'STRING' } as const;
  const form = await seedFormType(seededAdministrator, [
    occupation,
    { name: 'experience', label: 'Years of experience', dataType: 'INTEGER' },
  ]);
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  // The form is picked from the list; its latest version is taken, and its fields are shown.
  const steps = stepsSection(page);
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Participation form' }).click();
  const added = page.getByRole('group', { name: 'New step: Participation form' });
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(added.getByText('Choose the form participants fill.')).toBeVisible();
  await pick(page, added, 'Form', form.name);
  await expect(added.getByRole('combobox', { name: 'Version' })).toHaveText('Version 1 (latest)');
  const fields = added.getByRole('group', { name: 'What participants fill' });
  await expect(fields.getByText('Occupation')).toBeVisible();
  await expect(fields.getByText('Years of experience')).toBeVisible();
  await added.getByRole('switch', { name: 'Manual approval' }).click();
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(added).toHaveCount(0);
  await saveAndGoOnToAward(page);
  expect(formStepsOf(await held(viewer, draft.id), form.id)).toEqual([
    'PARTICIPATION_FORM_STEP revision 1 manual',
  ]);

  // The form changes while the step holds it: a new version, and the step stays on its own.
  await form.change('Asks for the company, no longer for the experience', [
    occupation,
    { name: 'company', label: 'Company', dataType: 'STRING' },
  ]);
  await openSetup(page, draft.id, PARTICIPATION);
  // The platform's line says who approves what is filled in.
  const formLine = await platformLineOf(viewer, draft.id, 'PARTICIPATION_FORM_STEP');
  expect(formLine).toMatch(/approved by the auctioneer/);
  await expect(steps.getByRole('listitem')).toContainText('Participation form');
  await expect(steps.getByRole('listitem')).toContainText(formLine);
  await steps.getByRole('button', { name: 'Edit Participation form' }).click();
  const editor = page.getByRole('group', { name: 'Step: Participation form' });
  await expect(editor.getByRole('combobox', { name: 'Form' })).toHaveText(form.name);
  await expect(editor.getByRole('combobox', { name: 'Version' })).toHaveText('Version 1');
  await expect(editor.getByText('A newer version of this form exists.')).toBeVisible();
  const held1 = editor.getByRole('group', { name: 'What participants fill' });
  await expect(held1.getByText('Years of experience')).toBeVisible();

  // The newer version, picked by hand: it says what it changed, and its fields are the ones shown.
  await pick(page, editor, 'Version', 'Version 2 (latest)');
  await expect(
    editor.getByText(
      'Asks for the company, no longer for the experience · Removed experience · Added company',
    ),
  ).toBeVisible();
  await expect(held1.getByText('Company')).toBeVisible();
  await expect(held1.getByText('Years of experience')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Save step' }).click();
  await expect(editor).toHaveCount(0);
  expect(formStepsOf(await held(viewer, draft.id), form.id)).toEqual([
    'PARTICIPATION_FORM_STEP revision 2 manual',
  ]);

  // A custom form asks for the same form once more; the participation form is there once.
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await expect(page.getByRole('menuitem', { name: 'Participation form' })).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Custom form' }).click();
  const custom = page.getByRole('group', { name: 'New step: Custom form' });
  await expect(custom.getByRole('switch', { name: 'Manual approval' })).toHaveCount(0);
  await pick(page, custom, 'Form', form.name);
  await expect(custom.getByRole('combobox', { name: 'Version' })).toHaveText('Version 2 (latest)');
  await custom.getByRole('button', { name: 'Add step' }).click();
  await expect(custom).toHaveCount(0);
  await expect(steps.getByRole('listitem')).toHaveCount(2);
  expect(formStepsOf(await held(viewer, draft.id), form.id)).toEqual([
    'PARTICIPATION_FORM_STEP revision 2 manual',
    'FORM_STEP revision 2',
  ]);

  // The form is deleted: the step keeps it and names it, and a new step can't take it.
  await form.remove();
  await openSetup(page, draft.id, PARTICIPATION);
  await steps.getByRole('button', { name: 'Edit Participation form' }).click();
  await expect(editor.getByRole('combobox', { name: 'Form' })).toHaveText(`${form.name} (deleted)`);
  await expect(
    editor.getByText('This form was deleted. The step keeps it; a new step can’t take it.'),
  ).toBeVisible();
  await expect(
    editor.getByRole('group', { name: 'What participants fill' }).getByText('Company'),
  ).toBeVisible();
  await editor.getByRole('button', { name: 'Cancel' }).click();
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Custom form' }).click();
  const formField = custom.getByRole('combobox', { name: 'Form' });
  await formField.or(custom.getByText(/No form has been made yet/)).waitFor();
  // Other forms may be there on this database; this one is no longer among them.
  if (await formField.isVisible()) {
    await formField.click();
    await expect(page.getByRole('option').first()).toBeVisible();
    await expect(page.getByRole('option', { name: form.name })).toHaveCount(0);
  }
});

/** "EMD DEPOSIT FIXED_AMOUNT 50000 REFUNDABLE/CREDITED/NON_REFUNDABLE", for each head of a payment, by name. */
function headsOf(step: unknown): string[] {
  type Named = Parameters<typeof nameOf>[0];
  type Head = {
    name: string;
    type: Named;
    basis: Named;
    value: number;
    baseHead?: string | null;
    refundTerms?: { noAward?: Named; settlement?: Named; unfulfilment?: Named } | null;
  };
  const answer = (given?: Named) => (given ? nameOf(given) : '-');
  return ((step as { heads?: Head[] }).heads ?? [])
    .map((head) => {
      const terms = head.refundTerms
        ? `${answer(head.refundTerms.noAward)}/${answer(head.refundTerms.settlement)}/${answer(head.refundTerms.unfulfilment)}`
        : 'no terms';
      const of = head.baseHead ? ` of ${head.baseHead}` : '';
      return `${head.name} ${nameOf(head.type)} ${nameOf(head.basis)} ${head.value}${of} ${terms}`;
    })
    .sort();
}

const headOf = (editor: Locator, place: number) =>
  editor.getByRole('group', { name: `Head ${place}` });

async function fillHead(head: Locator, name: string, description: string, value: string) {
  await head.getByLabel('Name').fill(name);
  await head.getByLabel('Description').fill(description);
  await head.getByLabel(/^(Amount|Percentage)/).fill(value);
}

test('a payment before the auction is saved with its heads (a deposit counted towards the price, a fee, a tax on the fee) and its deadline, read back, and changed on its own from online to offline', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, PARTICIPATION);

  // A payment starts paid online with one deposit, its refund terms preset by the screen.
  const steps = stepsSection(page);
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Payment' }).click();
  const added = page.getByRole('group', { name: 'New step: Payment' });
  await expect(added.getByRole('radio', { name: 'Online' })).toBeChecked();
  const deposit = headOf(added, 1);
  await expect(deposit.getByRole('combobox', { name: 'No award' })).toHaveText('Refundable');
  await expect(deposit.getByRole('combobox', { name: 'Unfulfilment' })).toHaveText(
    'Non-refundable',
  );

  // Not added while a head is not whole, or its amount has more decimals than the currency.
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(added.getByText('Check the heads of the payment.')).toBeVisible();
  await expect(deposit.getByText('Give the head a name.')).toBeVisible();
  await fillHead(deposit, 'EMD', 'Earnest money deposit', '50000.005');
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(deposit.getByText('An amount in INR has at most 2 decimals.')).toBeVisible();
  await deposit.getByLabel(/^Amount/).fill('50000');
  await pick(page, deposit, 'Settlement', 'Counted towards the price');

  await added.getByRole('button', { name: 'Add a head' }).click();
  await fillHead(headOf(added, 2), 'Participation fee', 'For taking part', '1000');
  await added.getByRole('button', { name: 'Add a head' }).click();
  const tax = headOf(added, 3);
  await pick(page, tax, 'Type', 'Tax');
  await fillHead(tax, 'GST', 'GST on the fee', '18');
  await pick(page, tax, 'Taken of', 'Participation fee');
  await expect(tax.getByText('A tax follows the head it is taken of.')).toBeVisible();
  await added.getByLabel('Name').first().fill('Earnest money deposit');
  await setLength(added, 'Deadline', 24);
  // A payment is said by the platform head by head: what each comes to and what becomes of it.
  await expect(platformDescription(added)).toContainText(
    "EMD: ₹50000.00. Returned if you don't win or the auction doesn't go ahead. Counted towards the price if you win.",
  );
  await expect(platformDescription(added)).toContainText('Pay 1 Day before Auction Start Time');
  await added.getByRole('button', { name: 'Add step' }).click();
  await expect(added).toHaveCount(0);
  await saveAndGoOnToAward(page);

  const saved = (await held(viewer, draft.id)).workflow?.[0] as {
    type?: Parameters<typeof nameOf>[0];
    mode?: Parameters<typeof nameOf>[0];
    deadline?: string;
  };
  expect(saved.type && nameOf(saved.type)).toBe('PRE_AUCTION_PAYMENT_STEP');
  expect(saved.mode && nameOf(saved.mode)).toBe('ONLINE');
  expect(saved.deadline).toBe('PT24H');
  expect(headsOf(saved)).toEqual([
    'EMD DEPOSIT FIXED_AMOUNT 50000 REFUNDABLE/CREDITED/NON_REFUNDABLE',
    'GST TAX PERCENTAGE_OF_HEAD 18 of Participation fee no terms',
    'Participation fee FEE FIXED_AMOUNT 1000 NON_REFUNDABLE/NON_REFUNDABLE/NON_REFUNDABLE',
  ]);

  // Read back: the platform's line of the payment, and the editor holds the heads in the screen's order.
  await openSetup(page, draft.id, PARTICIPATION);
  const paymentLine = await platformLineOf(viewer, draft.id, 'PRE_AUCTION_PAYMENT_STEP');
  await expect(steps.getByRole('listitem')).toContainText('Earnest money deposit');
  await expect(steps.getByRole('listitem')).toContainText(`Payment · ${paymentLine}`);
  await steps.getByRole('button', { name: 'Edit Earnest money deposit' }).click();
  const editor = page.getByRole('group', { name: 'Step: Earnest money deposit' });
  await expect(headOf(editor, 1).getByLabel('Name')).toHaveValue('EMD');
  await expect(headOf(editor, 2).getByLabel('Name')).toHaveValue('Participation fee');
  await expect(headOf(editor, 3).getByLabel('Name')).toHaveValue('GST');
  await expect(headOf(editor, 3).getByRole('combobox', { name: 'Taken of' })).toHaveText(
    'Participation fee',
  );
  await expect(headOf(editor, 1).getByRole('combobox', { name: 'Settlement' })).toHaveText(
    'Counted towards the price',
  );

  // Changed on its own: paid offline, the deposit a percentage of the opening price.
  await editor.getByRole('radio', { name: 'Offline' }).click();
  await pick(page, headOf(editor, 1), 'Basis', '% of the price');
  await expect(
    headOf(editor, 1).getByText('Before the auction the price is the opening price.'),
  ).toBeVisible();
  await headOf(editor, 1)
    .getByLabel(/^Percentage/)
    .fill('5');
  await editor.getByRole('button', { name: 'Save step' }).click();
  await expect(editor).toHaveCount(0);
  // The row says the changed payment in the platform's line, never the one of before.
  const paymentLineChanged = await platformLineOf(viewer, draft.id, 'PRE_AUCTION_PAYMENT_STEP');
  expect(paymentLineChanged).not.toBe(paymentLine);
  await expect(steps.getByRole('listitem')).toContainText(`Payment · ${paymentLineChanged}`);

  const changed = (await held(viewer, draft.id)).workflow?.[0] as {
    mode?: Parameters<typeof nameOf>[0];
  };
  expect(changed.mode && nameOf(changed.mode)).toBe('OFFLINE');
  expect(headsOf(changed)).toContain(
    'EMD DEPOSIT PERCENTAGE_OF_PRICE 5 REFUNDABLE/CREDITED/NON_REFUNDABLE',
  );

  // A payment is asked for any number of times: a second one, optional, without a deadline.
  await steps.getByRole('button', { name: 'Add a step' }).click();
  await page.getByRole('menuitem', { name: 'Payment' }).click();
  const second = page.getByRole('group', { name: 'New step: Payment' });
  await pick(page, headOf(second, 1), 'Type', 'Fee');
  await fillHead(headOf(second, 1), 'Catalogue fee', 'For the printed catalogue', '250.50');
  await second.getByRole('switch', { name: 'Mandatory' }).click();
  await second.getByRole('button', { name: 'Add step' }).click();
  await expect(second).toHaveCount(0);
  await expect(steps.getByRole('listitem')).toHaveCount(2);
  expect(stepsOf(await held(viewer, draft.id)).sort()).toEqual([
    'PRE_AUCTION_PAYMENT_STEP mandatory PT24H',
    'PRE_AUCTION_PAYMENT_STEP optional no deadline',
  ]);
});
