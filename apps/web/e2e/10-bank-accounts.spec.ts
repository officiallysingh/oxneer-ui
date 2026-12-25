/**
 * A person's bank accounts on the real backend: the first account with its cheque image, a
 * second one, another primary, a replaced cheque, the removal. And an administrator reading them.
 */
import { addOwnBankAccount, listBanks, listOwnBankAccounts, listUsers } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { CANCELLED_CHEQUE_MAX_BYTES } from '@/lib/files/shrink-image';

import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';
import { ONE_DOT_PNG } from './support/pictures';
import { giveSessionTo, signedInSession } from './support/session';

const PROFILE = '/profile';
const CHEQUE_ADDRESS = /\/api\/v1\/users\/me\/bank-details\/[0-9a-f]+\/cancel-check\?v=/;

/** An account number of this run. */
const newAccountNo = () => `5${String(Date.now()).slice(-11)}`;

async function participant(firstName: string) {
  const person = await seedParticipant({ namePrefix: 'e2e_bank', firstName, lastName: 'Rao' });
  return { person, session: await signedInSession(person) };
}

/** A photo of a cheque as a phone takes it: far more than the backend's 300 KB. */
async function largePhoto(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1200;
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(canvas.width, canvas.height);
    // Noise does not compress: the file stays large.
    for (let index = 0; index < pixels.data.length; index += 1) {
      pixels.data[index] = index % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  return Buffer.from(base64, 'base64');
}

/** The rows of the card: a toast is a list item too. */
const accountRows = (page: Page) =>
  page.locator('[data-slot="bank-accounts-card"]').getByRole('listitem');

async function chooseCheque(page: Page, photo: Buffer) {
  await page
    .getByLabel(/Cancelled cheque/)
    .setInputFiles({ name: 'cheque.png', mimeType: 'image/png', buffer: photo });
  await expect(page.getByRole('img', { name: 'The chosen cheque image' })).toBeVisible();
}

async function typeAccount(page: Page, ifscCode: string, accountNo: string) {
  await page.getByRole('textbox', { name: 'IFSC code' }).fill(ifscCode);
  await page.getByLabel(/^Account number/).fill(accountNo);
  await page.getByLabel(/^Re-enter account number/).fill(accountNo);
}

test('the first account needs its cheque image, which is made to fit, and is the primary one', async ({
  page,
  context,
}) => {
  const { session } = await participant('Asha');
  await giveSessionTo(context, session);
  const [bank] = await listBanks(session.api);
  const accountNo = newAccountNo();

  await page.goto(PROFILE);
  await expect(page.getByRole('heading', { name: 'No bank account yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Add bank account' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add bank account' });
  await typeAccount(page, `${bank!.ifscPrefix.toLowerCase()}0123456`, accountNo);
  // The code names the bank, from the platform's list.
  await expect(dialog.getByText(bank!.name)).toBeVisible();
  await expect(dialog.getByRole('switch', { name: 'Set as primary account' })).toBeChecked();

  await dialog.getByRole('button', { name: 'Save account' }).click();
  await expect(
    dialog.getByText('Add an image of a cancelled cheque of this account'),
  ).toBeVisible();
  expect(await listOwnBankAccounts(session.api)).toEqual([]);

  const photo = await largePhoto(page);
  expect(photo.byteLength).toBeGreaterThan(CANCELLED_CHEQUE_MAX_BYTES);
  await chooseCheque(page, photo);
  await dialog.getByRole('button', { name: 'Save account' }).click();

  await expect(page.getByText('Bank account added')).toBeVisible();
  await expect(dialog).toBeHidden();
  const row = accountRows(page).filter({ hasText: bank!.name });
  await expect(row.getByText(`•••• ${accountNo.slice(-4)}`)).toBeVisible();
  await expect(row.getByText('Primary', { exact: true })).toBeVisible();
  await expect(page.getByText(accountNo)).toHaveCount(0);

  const [saved] = await listOwnBankAccounts(session.api);
  expect(saved).toMatchObject({ accountNo, primary: true, ifscCode: `${bank!.ifscPrefix}0123456` });
  expect(saved!.cancelCheckUrl).toMatch(CHEQUE_ADDRESS);

  // The image the backend keeps is shown from its address, read with the person's session.
  await row.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'View cheque' }).click();
  const cheque = page.getByRole('img', { name: /^Cancelled cheque of/ });
  await expect(cheque).toBeVisible();
  await expect(cheque).toHaveAttribute('src', CHEQUE_ADDRESS);
  await expect
    .poll(() => cheque.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test('a second account, another primary, a replaced cheque and the removal', async ({
  page,
  context,
}) => {
  const { session } = await participant('Meera');
  const [firstBank, secondBank] = await listBanks(session.api);
  const firstNo = newAccountNo();
  await addOwnBankAccount(session.api, {
    bank: firstBank!.id,
    ifscCode: `${firstBank!.ifscPrefix}0123456`,
    accountNo: firstNo,
    cancelCheck: ONE_DOT_PNG,
    primary: true,
  });
  await giveSessionTo(context, session);
  const secondNo = `6${firstNo.slice(1)}`;

  await page.goto(PROFILE);
  const firstRow = accountRows(page).filter({ hasText: firstBank!.name });
  await expect(firstRow.getByText('Primary', { exact: true })).toBeVisible();

  // The same number again is said at the number.
  await page.getByRole('button', { name: 'Add account' }).click();
  const dialog = page.getByRole('dialog');
  await typeAccount(page, `${secondBank!.ifscPrefix}0654321`, firstNo);
  await chooseCheque(page, await largePhoto(page));
  await dialog.getByRole('button', { name: 'Save account' }).click();
  await expect(dialog.getByText('You have saved this account number already')).toBeVisible();

  await dialog.getByLabel(/^Account number/).fill(secondNo);
  await dialog.getByLabel(/^Re-enter account number/).fill(secondNo);
  await dialog.getByRole('button', { name: 'Save account' }).click();
  await expect(page.getByText('Bank account added')).toBeVisible();
  const secondRow = accountRows(page).filter({ hasText: secondBank!.name });
  await expect(secondRow.getByText(`•••• ${secondNo.slice(-4)}`)).toBeVisible();
  await expect(secondRow.getByText('Primary', { exact: true })).toHaveCount(0);

  // The second becomes the primary one: the first stops being it.
  await secondRow.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Make primary' }).click();
  await expect(secondRow.getByText('Primary', { exact: true })).toBeVisible();
  await expect(firstRow.getByText('Primary', { exact: true })).toHaveCount(0);

  // A new cheque image is a new address.
  const before = (await listOwnBankAccounts(session.api)).find((one) => one.accountNo === firstNo)!;
  await firstRow.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Edit details' }).click();
  await expect(dialog.getByRole('img', { name: 'The saved cheque image' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await chooseCheque(page, await largePhoto(page));
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Bank account updated')).toBeVisible();
  const after = (await listOwnBankAccounts(session.api)).find((one) => one.id === before.id)!;
  expect(after.cancelCheckUrl).not.toBe(before.cancelCheckUrl);
  expect(after).toMatchObject({ accountNo: firstNo, primary: false });

  // Removing the primary account asks which one takes its place.
  await secondRow.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Remove account…' }).click();
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText(
    'An auction you have entered keeps the account as you gave it there.',
  );
  await expect(confirmation.getByRole('radio')).toBeChecked();
  await confirmation.getByRole('button', { name: 'Remove account' }).click();
  await expect(confirmation).toBeHidden();
  await expect(secondRow).toHaveCount(0);
  await expect(firstRow.getByText('Primary', { exact: true })).toBeVisible();
  expect(await listOwnBankAccounts(session.api)).toEqual([
    expect.objectContaining({ id: before.id, primary: true }),
  ]);
});

test('an administrator reads a user’s accounts on the user’s page', async ({
  page,
  context,
  seededAdministrator,
}) => {
  const { person, session } = await participant('Kavya');
  const [bank] = await listBanks(session.api);
  const accountNo = newAccountNo();
  await addOwnBankAccount(session.api, {
    bank: bank!.id,
    ifscCode: `${bank!.ifscPrefix}0123456`,
    accountNo,
    cancelCheck: ONE_DOT_PNG,
    primary: true,
  });
  const found = await listUsers(seededAdministrator.api, { phrases: [person.username] });
  const id = found.content[0]?.id ?? '';
  await giveSessionTo(context, seededAdministrator);

  await page.goto(`/admin/users/${id}/view`);

  const row = page.getByRole('listitem').filter({ hasText: bank!.name });
  await expect(row.getByText(`•••• ${accountNo.slice(-4)}`)).toBeVisible();
  await expect(row.getByText('Primary', { exact: true })).toBeVisible();
  await expect(row.getByText('Cheque on file')).toBeVisible();
  await expect(page.getByText(accountNo)).toHaveCount(0);
});
