/**
 * The form steps of the auction page (L.2 to L.4): a participation form and a custom form are
 * read from the participant's own step, filled, sent and changed, with the answers and the file
 * there again when the step is opened anew. Each journey runs on the real backend, with an
 * auction, a form and people of its own.
 */
import type { Locator, Page } from '@playwright/test';

import {
  acceptTerms,
  answersOf,
  auctionPagePath,
  confirmStep,
  enterFormFor,
  FORM_LABELS,
  FORM_REFUSALS,
  FORM_STEP_NAMES,
  formStepIdsOf,
  join,
  pdfFileNamed,
  publishedAuctionWithForms,
  rejectStep,
  sendStep,
  stateOfStep,
  stepDialog,
  stepRow,
  stepsLeft,
} from './40-support';
import { expect, test } from './support/fixtures';
import type { Seed } from './support/seed';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

const { profile: PROFILE, company: COMPANY } = FORM_STEP_NAMES;

/** What the participant of these journeys answers. */
const ANSWERS = {
  occupation: 'Trader',
  sector: 'TRADE',
  company: { name: 'Acme Traders', size: 40 },
  brands: ['Acme', 'Bolt'],
};

/** An auction with the two forms, and someone who takes part and has accepted its terms. */
async function participantOfFormAuction(seed: Seed, administrator: ApiSession, firstName: string) {
  const auction = await publishedAuctionWithForms(seed, administrator);
  const participant = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName,
    lastName: 'Form',
  });
  const participantId = await join(participant.session, auction.id);
  await acceptTerms(participant.session, auction.id);
  const steps = await formStepIdsOf(participant.session, auction.id);
  return { auction, participant, participantId, steps };
}

/** Opens a step from its row of the checklist. */
async function openStep(page: Page, name: string): Promise<Locator> {
  await stepRow(page, name).getByRole('button').first().click();
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('heading', { name })).toBeVisible();
  return dialog;
}

/** A field by its label; a required one carries a mark after it. */
const field = (dialog: Locator, label: string) =>
  dialog.getByLabel(new RegExp(`^${label}\\s*\\*?$`));

async function chooseSector(page: Page, dialog: Locator, sector: string): Promise<void> {
  await dialog.getByRole('combobox', { name: FORM_LABELS.sector }).click();
  await page.getByRole('option', { name: sector }).click();
}

async function addBrand(dialog: Locator, position: number, brand: string): Promise<void> {
  await dialog.getByRole('button', { name: 'Add item' }).click();
  await field(dialog, `${FORM_LABELS.brands} ${position}`).fill(brand);
}

test('a participant fills the form with every kind of answer and a file, sends it, and finds all of it when they open the step again', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Fay',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openStep(page, PROFILE);
  await expect(dialog).toContainText('Participation form · Required');
  await expect(dialog).toContainText('To do');
  await expect(dialog).toContainText('The auctioneer checks what you give here.');

  await field(dialog, FORM_LABELS.occupation).fill(ANSWERS.occupation);
  await chooseSector(page, dialog, 'Trade');
  await field(dialog, FORM_LABELS.companyName).fill(ANSWERS.company.name);
  await field(dialog, FORM_LABELS.employees).fill(String(ANSWERS.company.size));
  await addBrand(dialog, 1, 'Acme');
  await addBrand(dialog, 2, 'Bolt');
  await dialog.locator('input[type=file]').setInputFiles(pdfFileNamed('licence.pdf'));
  await expect(dialog.getByRole('link', { name: 'Download licence.pdf' })).toBeVisible();

  await dialog.getByRole('button', { name: 'Send', exact: true }).click();

  // The dialog follows the record: the auctioneer approves this form, so it waits for them.
  await expect(dialog).toContainText('Waiting for the auctioneer');
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Send', exact: true })).toHaveCount(0);
  // What the backend keeps: the answers nested as the form defines them, the file by its id.
  const kept = await answersOf(participant.session, auction.id, steps.profile);
  expect(kept).toEqual({ ...ANSWERS, licence: expect.any(String) });
  expect(await stateOfStep(participant.session, auction.id, steps.profile)).toBe('SUBMITTED');

  await dialog.getByRole('button', { name: 'Back to the auction' }).click();
  await expect(stepRow(page, PROFILE)).toHaveAttribute('data-state', 'SUBMITTED');

  // Opened again, also after the page is loaded anew: the answers and the file are there.
  await page.reload();
  const again = await openStep(page, PROFILE);
  await expect(field(again, FORM_LABELS.occupation)).toHaveValue(ANSWERS.occupation);
  await expect(again.getByRole('combobox', { name: FORM_LABELS.sector })).toHaveText('Trade');
  await expect(field(again, FORM_LABELS.companyName)).toHaveValue(ANSWERS.company.name);
  await expect(field(again, FORM_LABELS.employees)).toHaveValue('40');
  await expect(field(again, `${FORM_LABELS.brands} 1`)).toHaveValue('Acme');
  await expect(field(again, `${FORM_LABELS.brands} 2`)).toHaveValue('Bolt');
  const file = again.getByRole('link', { name: 'Download licence.pdf' });
  await expect(file).toBeVisible();
  // The file is the participant's own: the backend gives it to them at the step's address.
  const address = await file.getAttribute('href');
  expect(address).toContain(`/participants/me/workflow/${steps.profile}/blobs/${kept.licence}`);
  const download = await participant.session.cookies.fetch(address!);
  expect(download.status).toBe(200);
});

test('what the backend refuses is said at its field, inside a group too, and the corrected form goes through', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Rex',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  const dialog = await openStep(page, PROFILE);
  await expect(field(dialog, FORM_LABELS.occupation)).toBeVisible();

  // Nothing answered: the form says so itself, and nothing is sent.
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(dialog).toContainText('Answer the form before you send it.');
  expect(await answersOf(participant.session, auction.id, steps.profile)).toEqual({});

  // Only the choice answered: the two required texts are refused, each in the form's sentence.
  await chooseSector(page, dialog, 'Industry');
  await expect(dialog).not.toContainText('Answer the form before you send it.');
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();

  const occupation = field(dialog, FORM_LABELS.occupation);
  const companyName = field(dialog, FORM_LABELS.companyName);
  await expect(occupation).toHaveAttribute('aria-invalid', 'true');
  await expect(occupation).toHaveAccessibleDescription(FORM_REFUSALS.occupation);
  await expect(companyName).toHaveAttribute('aria-invalid', 'true');
  await expect(companyName).toHaveAccessibleDescription(FORM_REFUSALS.companyName);
  await expect(occupation).toBeFocused();
  await expect(dialog.locator('[data-slot="step-problem"]')).toHaveText(
    'Some details are missing or invalid: check the highlighted fields',
  );
  // What was chosen is still there, and the step is still to do.
  await expect(dialog.getByRole('combobox', { name: FORM_LABELS.sector })).toHaveText('Industry');
  expect(await stateOfStep(participant.session, auction.id, steps.profile)).toBe('PENDING');

  await occupation.fill('Maker');
  await companyName.fill('Bolt Works');
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();

  await expect(dialog).toContainText('Waiting for the auctioneer');
  await expect(dialog.locator('[data-slot="step-problem"]')).toHaveCount(0);
  await expect(occupation).not.toHaveAttribute('aria-invalid', 'true');
  expect(await answersOf(participant.session, auction.id, steps.profile)).toEqual({
    occupation: 'Maker',
    sector: 'INDUSTRY',
    company: { name: 'Bolt Works' },
    brands: [],
  });
});

test('a file that is none of the accepted kinds is refused at the upload, and another file replaces the one given', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Uma',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  const dialog = await openStep(page, PROFILE);
  const picker = dialog.locator('input[type=file]');

  await picker.setInputFiles({
    name: 'tool.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([77, 90, 144, 0, 3, 0, 0, 0]),
  });
  const refused = dialog.getByRole('list', { name: 'Uploads' }).getByRole('listitem');
  await expect(refused).toContainText('tool.exe');
  await expect(refused.getByRole('alert')).toContainText('Invalid Media Type');
  await refused.getByRole('button', { name: 'Dismiss tool.exe' }).click();

  await picker.setInputFiles(pdfFileNamed('old-licence.pdf'));
  await expect(dialog.getByRole('link', { name: 'Download old-licence.pdf' })).toBeVisible();
  await expect(dialog).toContainText('Uploading another file replaces this one.');
  await picker.setInputFiles(pdfFileNamed('licence.pdf'));
  await expect(dialog.getByRole('link', { name: 'Download licence.pdf' })).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Download old-licence.pdf' })).toHaveCount(0);

  await field(dialog, FORM_LABELS.occupation).fill('Trader');
  await field(dialog, FORM_LABELS.companyName).fill('Acme');
  await dialog.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(dialog).toContainText('Waiting for the auctioneer');

  // The step names the second file; the first stays an upload nothing names.
  const kept = await answersOf(participant.session, auction.id, steps.profile);
  const files = await participant.session.api.GET(
    '/api/v1/auctions/{id}/participants/me/workflow/{stepId}/blobs',
    { params: { path: { id: auction.id, stepId: steps.profile } } },
  );
  const named = files.data?.find((file) => file.id === kept.licence);
  expect(named?.fileName).toBe('licence.pdf');

  // Taken out of the answer and saved: the form is kept without a file.
  await dialog.getByRole('button', { name: `Remove the file of ${FORM_LABELS.licence}` }).click();
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect
    .poll(async () => (await answersOf(participant.session, auction.id, steps.profile)).licence)
    .toBeUndefined();
  await expect(dialog.getByRole('link', { name: 'Download licence.pdf' })).toHaveCount(0);
});

test('a sent form is changed while it waits; once the auctioneer has approved it, a change goes back to them and says so first', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, participantId, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Cal',
  );
  const { session: auctioneer } = await seed.auctioneer();
  const profile = { id: steps.profile, type: 'PARTICIPATION_FORM_STEP', answers: ANSWERS } as const;
  await sendStep(participant.session, auction.id, profile);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  // While it waits for the auctioneer a change is just saved.
  const dialog = await openStep(page, PROFILE);
  await expect(dialog).toContainText('Waiting for the auctioneer');
  await expect(dialog.locator('[data-slot="step-change-waits"]')).toHaveCount(0);
  await field(dialog, FORM_LABELS.occupation).fill('Dealer');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect
    .poll(async () => (await answersOf(participant.session, auction.id, steps.profile)).occupation)
    .toBe('Dealer');
  await expect(dialog).toContainText('Waiting for the auctioneer');
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();

  await confirmStep(auctioneer, { auctionId: auction.id, participantId, stepId: steps.profile });
  await page.reload();
  await expect(stepRow(page, PROFILE)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepsLeft(page)).toHaveText('You’re ready to bid.');

  // Approved: the form says what a change costs before it is made.
  const approved = await openStep(page, PROFILE);
  await expect(approved).toContainText('Done');
  await expect(approved.locator('[data-slot="step-change-waits"]')).toHaveText(
    'Your change goes back to the auctioneer for confirmation, and the step counts again only once they confirm it.',
  );
  await expect(field(approved, FORM_LABELS.occupation)).toHaveValue('Dealer');
  // Nothing changed, nothing to save: an untouched save would cost the approval for nothing.
  await expect(approved.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await field(approved, FORM_LABELS.occupation).fill('Broker');
  await approved.getByRole('button', { name: 'Save changes' }).click();

  await expect(approved).toContainText('Waiting for the auctioneer');
  await expect(approved.locator('[data-slot="step-change-waits"]')).toHaveCount(0);
  expect(await stateOfStep(participant.session, auction.id, steps.profile)).toBe('SUBMITTED');
  await approved.getByRole('button', { name: 'Back to the auction' }).click();
  await expect(stepsLeft(page)).not.toHaveText('You’re ready to bid.');
});

test('a form the auctioneer sent back shows their reason with the answers given, and is sent again', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, participantId, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Ida',
  );
  const { session: auctioneer } = await seed.auctioneer();
  const profile = { id: steps.profile, type: 'PARTICIPATION_FORM_STEP', answers: ANSWERS } as const;
  await sendStep(participant.session, auction.id, profile);
  await rejectStep(
    auctioneer,
    { auctionId: auction.id, participantId, stepId: steps.profile },
    'Name the company as it is registered.',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openStep(page, PROFILE);
  await expect(dialog.locator('[data-slot="step-rejection"]')).toContainText(
    'Name the company as it is registered.',
  );
  await expect(field(dialog, FORM_LABELS.companyName)).toHaveValue(ANSWERS.company.name);
  await field(dialog, FORM_LABELS.companyName).fill('Acme Traders Pvt Ltd');
  await dialog.getByRole('button', { name: 'Send again' }).click();

  await expect(dialog).toContainText('Waiting for the auctioneer');
  await expect(dialog.locator('[data-slot="step-rejection"]')).toHaveCount(0);
  const kept = await answersOf(participant.session, auction.id, steps.profile);
  expect(kept.company).toEqual({ name: 'Acme Traders Pvt Ltd', size: 40 });
});

test('a form the auctioneer filled in the participant’s place shows what they entered, as their doing', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, participantId, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Ned',
  );
  const { session: auctioneer } = await seed.auctioneer();
  await enterFormFor(
    auctioneer,
    { auctionId: auction.id, participantId, stepId: steps.profile },
    'PARTICIPATION_FORM_STEP',
    { occupation: 'Broker', company: { name: 'Bolt' } },
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openStep(page, PROFILE);

  await expect(dialog).toContainText('Done');
  await expect(dialog.locator('[data-slot="step-done-for-you"]')).toBeVisible();
  await expect(field(dialog, FORM_LABELS.occupation)).toHaveValue('Broker');
  await expect(field(dialog, FORM_LABELS.companyName)).toHaveValue('Bolt');
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeVisible();
});

test('an optional custom form is done as soon as it is sent, is changed without a word, and what is typed survives closing the dialog', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const { auction, participant, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Oli',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openStep(page, COMPANY);
  await expect(dialog).toContainText('Form · Optional');
  await field(dialog, FORM_LABELS.occupation).fill('Trader');
  await field(dialog, FORM_LABELS.companyName).fill('Acme');

  // Closed before it is sent, and another step looked at meanwhile: nothing typed is lost.
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();
  const other = await openStep(page, PROFILE);
  await expect(field(other, FORM_LABELS.occupation)).toHaveValue('');
  await other.getByRole('button', { name: 'Back to the auction' }).click();
  const again = await openStep(page, COMPANY);
  await expect(field(again, FORM_LABELS.occupation)).toHaveValue('Trader');
  await expect(field(again, FORM_LABELS.companyName)).toHaveValue('Acme');

  await again.getByRole('button', { name: 'Send', exact: true }).click();

  // Nobody approves this form: it is done at once.
  await expect(again).toContainText('Done');
  expect(await stateOfStep(participant.session, auction.id, steps.company)).toBe('COMPLETED');
  await expect(again.locator('[data-slot="step-change-waits"]')).toHaveCount(0);
  // The mandatory form is still to do: the dialog leads there.
  await expect(again.getByRole('button', { name: `Next: ${PROFILE}` })).toBeVisible();

  await field(again, FORM_LABELS.companyName).fill('Acme Traders');
  await again.getByRole('button', { name: 'Save changes' }).click();
  await expect
    .poll(async () => (await answersOf(participant.session, auction.id, steps.company)).company)
    .toEqual({ name: 'Acme Traders' });
  await expect(again).toContainText('Done');
  expect(await stateOfStep(participant.session, auction.id, steps.company)).toBe('COMPLETED');
});

test('someone who does not take part reads what the form asks, signed in or not, and has nothing to fill', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const auction = await publishedAuctionWithForms(seed, seededAdministrator);
  const asked = [
    `${FORM_LABELS.occupation} (required)`,
    FORM_LABELS.sector,
    FORM_LABELS.company,
    FORM_LABELS.brands,
    FORM_LABELS.licence,
  ];

  // A visitor.
  await page.goto(auctionPagePath(auction.id));
  const dialog = await openStep(page, PROFILE);
  await expect(dialog.locator('[data-slot="step-form-asked"]').getByRole('listitem')).toHaveText(
    asked,
  );
  await expect(dialog).toContainText('You can do this step once you take part in the auction.');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: /Send|Save/ })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Back to the auction' }).click();

  // Someone signed in who has not joined.
  const onlooker = await seedParticipant({
    namePrefix: 'e2e_bidder',
    firstName: 'Vik',
    lastName: 'Form',
  });
  await browseAs(onlooker.session);
  await page.goto(auctionPagePath(auction.id));
  const theirs = await openStep(page, PROFILE);
  await expect(theirs.locator('[data-slot="step-form-asked"]').getByRole('listitem')).toHaveText(
    asked,
  );
  await expect(theirs.getByRole('textbox')).toHaveCount(0);
});

test('on a phone the form is filled in a dialog no wider than the screen, and the button that sends stays in sight', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { auction, participant, steps } = await participantOfFormAuction(
    seed,
    seededAdministrator,
    'Pia',
  );
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  const dialog = await openStep(page, PROFILE);
  await expect(field(dialog, FORM_LABELS.occupation)).toBeVisible();
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  const send = dialog.getByRole('button', { name: 'Send', exact: true });
  await expect(send).toBeInViewport({ ratio: 1 });

  // The last field of a form longer than the screen is reached by scrolling inside the dialog.
  await addBrand(dialog, 1, 'Acme');
  await dialog.getByRole('button', { name: 'Choose a file' }).scrollIntoViewIfNeeded();
  await expect(dialog.getByRole('button', { name: 'Choose a file' })).toBeInViewport();
  await expect(send).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);

  // Sent from the foot while the form's top is out of sight: the refusal is brought into view.
  await send.click();
  await expect(dialog.locator('[data-slot="step-problem"]')).toBeVisible();
  await expect(field(dialog, FORM_LABELS.occupation)).toBeFocused();
  await expect(field(dialog, FORM_LABELS.occupation)).toBeInViewport();
  expect(await stateOfStep(participant.session, auction.id, steps.profile)).toBe('PENDING');
});
