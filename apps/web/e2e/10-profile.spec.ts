/**
 * A person's own profile on the real backend: the name, the mobile number, the picture and the
 * password (ui-status S8.1 and S8.2, design brief R7).
 */
import { updateOwnProfile } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { PROFILE_PICTURE_MAX_BYTES } from '@/lib/files/shrink-image';

import { fillSignIn } from './10-support';
import { expect, test } from './support/fixtures';
import { newPassword, seedParticipant } from './support/seed/users';
import { giveSessionTo, signedInSession, userOf } from './support/session';

const PROFILE = '/profile';
const OWN_PICTURE = /\/api\/v1\/users\/me\/profile-picture\?v=/;

/** A mobile number of this run: one that is taken would be refused. */
const newMobile = () => `9${String(Date.now()).slice(-9)}`;

async function participant(firstName: string) {
  const person = await seedParticipant({ namePrefix: 'e2e_profile', firstName, lastName: 'Rao' });
  return { person, session: await signedInSession(person) };
}

/** A photo as a phone takes it: far more than the backend's 100 KB. */
async function largePhoto(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 1400;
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

test('a changed name and mobile number are saved, and are there after a reload', async ({
  page,
  context,
}) => {
  const { session } = await participant('Asha');
  await giveSessionTo(context, session);
  const mobile = newMobile();

  await page.goto(PROFILE);
  await expect(page.getByRole('textbox', { name: 'First name' })).toHaveValue('Asha');
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();

  await page.getByRole('textbox', { name: 'Last name' }).fill('Rao Iyer');
  await page.getByRole('textbox', { name: 'Mobile number' }).fill(mobile);
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByText('Profile saved')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  expect(await userOf(session)).toMatchObject({ lastName: 'Rao Iyer', mobileNo: mobile });

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Last name' })).toHaveValue('Rao Iyer');
  await expect(page.getByRole('textbox', { name: 'Mobile number' })).toHaveValue(mobile);

  // The number can be replaced, not removed.
  await page.getByRole('textbox', { name: 'Mobile number' }).fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('A mobile number can be replaced, but not removed')).toBeVisible();
});

test('a large photo is made to fit, saved, shown from its address, and taken away again', async ({
  page,
  context,
}) => {
  const { session } = await participant('Kiran');
  await giveSessionTo(context, session);
  const sentPictures: string[] = [];
  await page.route('**/api/v1/users/me', async (route) => {
    const sent = route.request().postDataJSON() as { profilePicture?: string } | null;
    if (typeof sent?.profilePicture === 'string') sentPictures.push(sent.profilePicture);
    await route.continue();
  });

  await page.goto(PROFILE);
  const photo = await largePhoto(page);
  expect(photo.byteLength).toBeGreaterThan(10 * PROFILE_PICTURE_MAX_BYTES);

  await page.getByRole('button', { name: 'Change profile picture' }).click();
  const picker = page.getByRole('dialog', { name: 'Upload profile picture' });
  await picker
    .locator('input[type="file"]')
    .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo });
  await picker.getByRole('button', { name: 'Apply' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();

  // What was sent fits the limit: Base64 is four characters for three bytes.
  const sent = sentPictures[0] ?? '';
  expect(sent.startsWith('data:image/jpeg;base64,')).toBe(true);
  expect((sent.length * 3) / 4).toBeLessThanOrEqual(PROFILE_PICTURE_MAX_BYTES);

  // Shown from the address the backend gives, and it is a picture.
  expect((await userOf(session)).profilePictureUrl).toMatch(OWN_PICTURE);
  const saved = page.locator('form img[alt="Profile"]');
  await expect(saved).toHaveAttribute('src', OWN_PICTURE);
  await expect
    .poll(() => saved.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Change profile picture' }).click();
  await picker.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Profile saved').last()).toBeVisible();
  await expect(saved).toHaveCount(0);
  await expect.poll(async () => (await userOf(session)).profilePictureUrl ?? null).toBeNull();
  expect(sentPictures[1]).toBe('');
});

test('a mobile number another account has is told at its field', async ({ page, context }) => {
  const other = await participant('Meera');
  const taken = newMobile();
  await updateOwnProfile(other.session.api, { mobileNo: taken });
  const { session } = await participant('Dev');
  await giveSessionTo(context, session);

  await page.goto(PROFILE);
  await page.getByRole('textbox', { name: 'Mobile number' }).fill(taken);
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByText('This mobile number is already registered')).toBeVisible();
  expect((await userOf(session)).mobileNo ?? null).toBeNull();
});

test('nobody signed in is sent to the sign-in page, and comes back to the profile', async ({
  page,
}) => {
  const { person } = await participant('Nila');

  await page.goto(PROFILE);
  await expect(page).toHaveURL(/\/sign-in\?/);

  await fillSignIn(page, person.username, person.password);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('textbox', { name: 'First name' })).toHaveValue('Nila');
});

test('a password changed from the profile signs the person out; the new one signs in', async ({
  page,
  context,
}) => {
  const { person, session } = await participant('Tara');
  await giveSessionTo(context, session);
  const chosen = newPassword();

  await page.goto(PROFILE);
  await page.getByRole('button', { name: 'Change password' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change password' });
  await expect(dialog.getByText('you are signed out everywhere')).toBeVisible();

  // A wrong current password is told at its field, and the person stays.
  await dialog.getByRole('textbox', { name: 'Current password' }).fill(`${chosen}x`);
  await dialog.getByRole('textbox', { name: 'New password' }).fill(chosen);
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(dialog.getByText('The current password is wrong')).toBeVisible();

  await dialog.getByRole('textbox', { name: 'Current password' }).fill(person.password);
  await dialog.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/\/sign-in\?/);
  await expect(page.getByRole('status')).toHaveText(
    'Password changed. Sign in with your new password.',
  );

  await fillSignIn(page, person.username, person.password);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Invalid credentials');
  await fillSignIn(page, person.username, chosen);
  await expect(page).toHaveURL(/\/profile$/);
});
