/**
 * The auction's own files, on the real backend: pictures and documents are uploaded to a draft
 * one after another, shown in their groups, downloaded and deleted, each at once and without a
 * save; the wizard's next save still goes through, because every file change moves the setup's
 * version; and once published they are only shown (brief B1; setup.md, "Files of the auction and
 * of its workflow").
 */
import { readFile } from 'node:fs/promises';

import {
  filesOfAuction,
  getAuction,
  listFiles,
  publishAuction,
  updateAuction,
  uploadFile,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { SAVE_AND_CONTINUE, openSetup, saveBasicsChange, startNewAuction } from './20-support';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import type { ApiSession } from './support/session';

const ONE_DOT = Buffer.from(ONE_DOT_PNG.split(',')[1] ?? '', 'base64');
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: ONE_DOT });
// What a file is the backend reads from its content: this one begins as a PDF does.
const REPORT = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);
const pdf = (name: string) => ({ name, mimeType: 'application/pdf', buffer: REPORT });

const fileInput = (page: Page) => page.locator('#auctionFiles input[type="file"]');
const group = (page: Page, title: string) => page.getByRole('group', { name: title });

/** The auction's own files as the backend holds them: "IMAGE front.png". */
async function ownFiles(viewer: ApiSession, auctionId: string): Promise<string[]> {
  const files = await listFiles(viewer.api, filesOfAuction(auctionId));
  return files
    .filter((file) => file.classifier === 'AUCTION_FILE')
    .map((file) => `${file.type} ${file.fileName}`)
    .sort();
}

test('a new auction takes files only once it is saved', async ({ page, browseAs, seed }) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);

  await startNewAuction(page, `Filed ${uniqueName('auction')}`);

  await expect(page.getByText(/Files can be added once the auction is saved/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose files' })).toHaveCount(0);
});

test('files of a draft are uploaded, grouped, downloaded and deleted at once, and the next save goes through', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);
  await expect(page.getByText('No files yet.')).toBeVisible();
  await expect(page.getByText('0 of 50 files.')).toBeVisible();

  // Two picked together go up one after another, and each is the auction's at once.
  await fileInput(page).setInputFiles([png('front.png'), pdf('inspection.pdf')]);
  await expect(group(page, 'Pictures (1)').getByText('front.png')).toBeVisible();
  await expect(group(page, 'Documents (1)').getByText('inspection.pdf')).toBeVisible();
  await expect(page.getByText('2 of 50 files.')).toBeVisible();
  expect(await ownFiles(auctioneer.session, draft.id)).toEqual([
    'DOCUMENT inspection.pdf',
    'IMAGE front.png',
  ]);

  // A photographed certificate is kept as a document.
  await page.getByRole('checkbox', { name: 'Keep pictures as documents' }).check();
  await fileInput(page).setInputFiles(png('certificate.png'));
  await expect(group(page, 'Documents (2)').getByText('certificate.png')).toBeVisible();
  await expect(group(page, 'Pictures (1)')).toBeVisible();

  // The content comes back as it was sent.
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download inspection.pdf' }).click();
  const downloaded = await (await downloading).path();
  expect((await readFile(downloaded)).equals(REPORT)).toBe(true);

  // Each upload moved the setup's version; the wizard took it, so its save is not refused.
  const renamed = `Filed ${uniqueName('auction')}`;
  await page.locator('#title').fill(renamed);
  await saveBasicsChange(page);
  expect((await getAuction(auctioneer.session.api, draft.id, [])).data.title).toBe(renamed);

  // A file is deleted after a question, and is gone at once.
  await openSetup(page, draft.id, 1);
  await page.getByRole('button', { name: 'Delete front.png' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('front.png')).toHaveCount(0);
  await expect(page.getByText('2 of 50 files.')).toBeVisible();
  expect(await ownFiles(auctioneer.session, draft.id)).toEqual([
    'DOCUMENT certificate.png',
    'DOCUMENT inspection.pdf',
  ]);

  // The delete moved the version too.
  const renamedAgain = `Filed ${uniqueName('auction')}`;
  await page.locator('#title').fill(renamedAgain);
  await saveBasicsChange(page);
  expect((await getAuction(auctioneer.session.api, draft.id, [])).data.title).toBe(renamedAgain);
});

test('a file the backend does not take stays in the line with its sentence', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const draft = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);
  await expect(page.getByText('0 of 50 files.')).toBeVisible();

  // A program is none of the accepted types, whatever its name says.
  const program = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(256)]);
  await fileInput(page).setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: program,
  });

  const refused = page.getByRole('list', { name: 'Uploads' }).getByRole('listitem');
  await expect(refused.getByRole('alert')).toBeVisible();
  await expect(page.getByText('0 of 50 files.')).toBeVisible();
  expect(await ownFiles(auctioneer.session, draft.id)).toEqual([]);

  await refused.getByRole('button', { name: 'Dismiss photo.png' }).click();
  await expect(page.getByRole('list', { name: 'Uploads' })).toHaveCount(0);
});

test('a file added after somebody else saved the auction does not hide their change', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  const api = auctioneer.session.api;
  const draft = await seed.auction('DRAFT');
  await browseAs(auctioneer.session);
  await openSetup(page, draft.id, 1);
  await expect(page.getByText('0 of 50 files.')).toBeVisible();

  // A colleague saves the description after this wizard read the auction.
  const theirDescription = `${draft.title}, described by the colleague`;
  const opened = await getAuction(api, draft.id, []);
  await updateAuction(api, draft.id, { description: theirDescription }, opened.etag);

  // The upload is checked against no version, and answers one that covers their change too.
  await fileInput(page).setInputFiles(png('front.png'));
  await expect(group(page, 'Pictures (1)').getByText('front.png')).toBeVisible();

  // The wizard did not take that version: its save is refused, and it asks.
  await page.locator('#title').fill(`${draft.title}, renamed by me`);
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByRole('alertdialog', { name: 'Someone else changed this auction' }),
  ).toBeVisible();
  const held = await getAuction(api, draft.id, []);
  expect(held.data.title).toBe(draft.title);
  expect(held.data.description).toBe(theirDescription);
});

test('once published the files are only shown', async ({ page, browseAs, seed }) => {
  const auctioneer = await seed.auctioneer();
  const scheduled = await seed.auction('SCHEDULED');
  const place = filesOfAuction(scheduled.id);
  await uploadFile(auctioneer.session.api, place, new File([ONE_DOT], 'front.png'));
  await publishAuction(auctioneer.session.api, scheduled.id, { type: 'AT_START' });
  await browseAs(auctioneer.session);

  await openSetup(page, scheduled.id, 1);

  await expect(group(page, 'Pictures (1)').getByText('front.png')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download front.png' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose files' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete front.png' })).toHaveCount(0);
});
