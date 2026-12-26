/**
 * The terms step of the auction page (L.7): the terms are read as they were written or downloaded
 * as a document, by everyone; whoever takes part accepts them once. Each journey runs on the real
 * backend, with an auction and people of its own.
 */
import { readFile } from 'node:fs/promises';

import {
  actionPanel,
  auctionPagePath,
  acceptTerms,
  join,
  publishedAuctionWithSteps,
  publishedAuctionWithTerms,
  SEEDED_FILES,
  SEEDED_TERMS,
  stateOfStep,
  STEP_NAMES,
  stepDialog,
  stepRow,
  stepsLeft,
  TERMS_DOCUMENT_TEXT,
} from './40-support';
import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';

const TERMS = 'Terms and Conditions';

const newParticipant = (firstName: string) =>
  seedParticipant({ namePrefix: 'e2e_bidder', firstName, lastName: 'Terms' });

/** Terms as the editor writes them. */
const WRITTEN =
  '<h2>Rules of the sale</h2><p>Pay <strong>within three days</strong> of the award.</p>' +
  '<ul><li><p>No returns.</p></li><li><p>Collection by the buyer.</p></li></ul>' +
  '<p>More at <a href="https://example.com/rules">our rules</a>.</p>';

/** Terms as someone writes them who wants to run their own code in a participant's browser. */
const HOSTILE =
  '<p onclick="window.__pwned = \'click\'" style="position:fixed;inset:0">Read these terms.</p>' +
  '<script>window.__pwned = "script"</script>' +
  '<img src="x" onerror="window.__pwned = \'picture\'">' +
  '<iframe srcdoc="<script>parent.__pwned = \'frame\'</script>"></iframe>' +
  '<p><a href="javascript:window.__pwned = \'link\'">Open the rules</a></p>' +
  // A browser hides a form's own properties behind fields of these names; reading them would break the page.
  '<form><input name="tagName"><input name="childNodes"><input name="nodeType"><p>Signed by the seller.</p></form>';

test('a participant opens the terms from the panel, reads them as they were written, and accepts them', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithTerms(seed, { text: WRITTEN });
  const participant = await newParticipant('Tara');
  await join(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  await actionPanel(page).getByRole('button', { name: 'Complete the steps' }).click();

  // The step, what it is and how far the person is with it.
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('heading', { name: TERMS })).toBeVisible();
  await expect(dialog).toContainText('Terms and conditions · Required');
  await expect(dialog).toContainText('To do');
  // The terms with their structure: a heading, bold words, a list, a link that leaves the page.
  const terms = dialog.getByRole('region', { name: 'The terms' });
  await expect(terms.getByRole('heading', { name: 'Rules of the sale' })).toBeVisible();
  await expect(terms.locator('strong')).toHaveText('within three days');
  await expect(terms.getByRole('listitem')).toHaveText(['No returns.', 'Collection by the buyer.']);
  const link = terms.getByRole('link', { name: 'our rules' });
  await expect(link).toHaveAttribute('href', 'https://example.com/rules');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link).toHaveAttribute('target', '_blank');

  await dialog.getByRole('button', { name: 'I accept' }).click();

  // The dialog follows the record: the step is done, and stays so.
  await expect(dialog.locator('[data-slot="terms-accepted"]')).toContainText(
    'You accepted these terms on',
  );
  await expect(dialog).toContainText('Done');
  await expect(dialog.getByRole('button', { name: 'I accept' })).toHaveCount(0);
  // It was the only step: nothing leads on.
  await expect(dialog.getByRole('button', { name: /^Next:/ })).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Back to the auction' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(stepRow(page, TERMS)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepRow(page, TERMS).getByRole('button')).toHaveText('View');
  await expect(stepsLeft(page)).toHaveText('You’re ready to bid.');
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'READY');

  // And so the backend keeps it.
  const { terms: termsId } = await stepIdsOfTerms(participant.session, auction.id);
  expect(await stateOfStep(participant.session, auction.id, termsId)).toBe('COMPLETED');
});

/** The id of the one step of an auction that has only its terms. */
async function stepIdsOfTerms(
  participant: Parameters<typeof stateOfStep>[0],
  auctionId: string,
): Promise<{ terms: string }> {
  const { data } = await participant.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auctionId } },
  });
  const terms = data?.workflow?.[0]?.id;
  if (!terms) throw new Error(`The auction ${auctionId} shows no step.`);
  return { terms };
}

test('terms written to run code in the reader’s browser are shown as text, and nothing of them runs', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithTerms(seed, { text: HOSTILE });
  const participant = await newParticipant('Uma');
  await join(participant.session, auction.id);
  // The backend keeps the text as it was written: the page is what stands between it and the reader.
  const { data } = await participant.session.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auction.id } },
  });
  expect(JSON.stringify(data?.workflow?.[0])).toContain('<script>');
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  await stepRow(page, TERMS)
    .getByRole('button', { name: `Complete “${TERMS}”` })
    .click();

  const terms = stepDialog(page).getByRole('region', { name: 'The terms' });
  await expect(terms).toContainText('Read these terms.');
  await expect(terms).toContainText('Open the rules');
  await expect(terms).toContainText('Signed by the seller.');
  await expect(
    terms.locator('script, img, iframe, a, form, input, [onclick], [onerror], [style]'),
  ).toHaveCount(0);
  // The words that were a link and the paragraph that had a handler do nothing when pressed.
  await terms.getByText('Open the rules').click();
  await terms.getByText('Read these terms.').click();
  expect(
    await page.evaluate(() => (window as unknown as { __pwned?: string }).__pwned),
  ).toBeUndefined();
  // The paragraph did not cover the page: the step can be accepted.
  await stepDialog(page).getByRole('button', { name: 'I accept' }).click();
  await expect(stepDialog(page).locator('[data-slot="terms-accepted"]')).toBeVisible();
});

test('terms given as a document are downloaded: by a visitor to read, by a participant before accepting', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithTerms(seed, { asDocument: true, text: '' });

  // Nobody signed in: the terms of a public auction can be read before deciding anything.
  await page.goto(auctionPagePath(auction.id));
  await stepRow(page, TERMS)
    .getByRole('button', { name: `View “${TERMS}”` })
    .click();
  const dialog = stepDialog(page);
  await expect(dialog.locator('[data-slot="terms-document"]')).toContainText(
    'The terms are in a document. Download and read it before you accept.',
  );
  await expect(dialog.getByRole('region', { name: 'The terms' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'I accept' })).toHaveCount(0);
  await expect(dialog.locator('[data-slot="step-closed"]')).toHaveText(
    'You can do this step once you take part in the auction.',
  );
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('link', { name: `Download ${SEEDED_FILES.termsDocument}` }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(SEEDED_FILES.termsDocument);
  expect(await readFile(await download.path(), 'utf8')).toBe(TERMS_DOCUMENT_TEXT);

  // Someone who takes part downloads the same document and accepts.
  const participant = await newParticipant('Vik');
  await join(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  await actionPanel(page).getByRole('button', { name: 'Complete the steps' }).click();
  const [again] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('link', { name: `Download ${SEEDED_FILES.termsDocument}` }).click(),
  ]);
  expect(await readFile(await again.path(), 'utf8')).toBe(TERMS_DOCUMENT_TEXT);
  await dialog.getByRole('button', { name: 'I accept' }).click();
  await expect(dialog.locator('[data-slot="terms-accepted"]')).toBeVisible();
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'READY');
});

test('terms written and given as a document show both; plain words keep their lines', async ({
  page,
  seed,
}) => {
  const auction = await publishedAuctionWithTerms(seed, {
    text: 'Offer only what you will pay.\nPay within three days.',
    asDocument: true,
  });

  await page.goto(auctionPagePath(auction.id));
  await stepRow(page, TERMS)
    .getByRole('button', { name: `View “${TERMS}”` })
    .click();

  const dialog = stepDialog(page);
  const paragraph = dialog.getByRole('region', { name: 'The terms' }).locator('p');
  await expect(paragraph).toHaveText('Offer only what you will pay.\nPay within three days.', {
    useInnerText: true,
  });
  await expect(dialog.locator('[data-slot="terms-document"]')).toContainText(
    'The terms as a document.',
  );
  await expect(
    dialog.getByRole('link', { name: `Download ${SEEDED_FILES.termsDocument}` }),
  ).toBeVisible();
});

test('after the terms the dialog leads to the next step to do', async ({
  page,
  seed,
  seededAdministrator,
  browseAs,
}) => {
  const auction = await publishedAuctionWithSteps(seed, seededAdministrator);
  const participant = await newParticipant('Wim');
  await join(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  // The list leads to the terms: the first mandatory step to do.
  await actionPanel(page).getByRole('button', { name: 'Complete the steps' }).click();
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.terms })).toBeVisible();
  await expect(dialog.getByRole('region', { name: 'The terms' })).toHaveText(SEEDED_TERMS);
  await expect(dialog.getByRole('button', { name: /^Next:/ })).toHaveCount(0);

  await dialog.getByRole('button', { name: 'I accept' }).click();

  await dialog.getByRole('button', { name: `Next: ${STEP_NAMES.profile}` }).click();
  await expect(dialog.getByRole('heading', { name: STEP_NAMES.profile })).toBeVisible();
  await expect(dialog).toContainText('Participation form · Required');
  // Behind the dialog the list has followed.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(stepRow(page, STEP_NAMES.terms)).toHaveAttribute('data-state', 'COMPLETED');
  await expect(stepsLeft(page)).toHaveText('2 steps left before you can bid.');
});

test('an acceptance the backend refuses is said in its sentence, and the dialog shows what the step has become', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithTerms(seed, { text: WRITTEN });
  const participant = await newParticipant('Xan');
  await join(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));
  await actionPanel(page).getByRole('button', { name: 'Complete the steps' }).click();
  const dialog = stepDialog(page);
  await expect(dialog.getByRole('button', { name: 'I accept' })).toBeVisible();

  // Accepted elsewhere (another tab, a phone) while this dialog still offers it.
  await acceptTerms(participant.session, auction.id);
  await dialog.getByRole('button', { name: 'I accept' }).click();

  await expect(dialog.locator('[data-slot="step-problem"]')).toContainText('already completed');
  await expect(dialog.locator('[data-slot="terms-accepted"]')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'I accept' })).toHaveCount(0);
});

test('on a phone the terms are read in a dialog no wider than the screen, and long terms scroll inside it', async ({
  page,
  seed,
  browseAs,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const long = Array.from(
    { length: 40 },
    (_unused, index) => `<p>Clause ${index + 1}: the buyer pays in full before collection.</p>`,
  ).join('');
  const auction = await publishedAuctionWithTerms(seed, { text: long });
  const participant = await newParticipant('Yul');
  await join(participant.session, auction.id);
  await browseAs(participant.session);
  await page.goto(auctionPagePath(auction.id));

  await stepRow(page, TERMS)
    .getByRole('button', { name: `Complete “${TERMS}”` })
    .click();

  const dialog = stepDialog(page);
  const terms = dialog.getByRole('region', { name: 'The terms' });
  await expect(terms).toContainText('Clause 40');
  // Measured once the dialog has come to rest: it slides in.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.height).toBeLessThanOrEqual(844);
  // The terms scroll in their own box; the button to accept stands whole below them.
  expect(await terms.evaluate((box) => box.scrollHeight > box.clientHeight)).toBe(true);
  await expect(dialog.getByRole('button', { name: 'I accept' })).toBeInViewport({ ratio: 1 });
  const widerBy = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(widerBy).toBe(0);
});
