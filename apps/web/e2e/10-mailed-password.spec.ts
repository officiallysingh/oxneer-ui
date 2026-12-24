/**
 * The first sign-in of an account an administrator made, on the real backend: the mailed
 * password, the email's verification, the hold until the person has chosen their own password,
 * and the sign-in with it (ui-status S5 and S7, design brief R3 and R6).
 */
import { ROUTES } from '@/lib/routes';

import { accountMadeByAdministrator, enterCode, fillSignIn, signInThroughForm } from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { newPassword, seedParticipant } from './support/seed/users';

const CHANGE_PASSWORD = new RegExp(`${ROUTES.changePassword}$`);
const SIGN_IN = new RegExp(`${ROUTES.signIn}$`);

test('mailed password, verified email, own password: the whole first sign-in', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_mailed',
    emailVerified: false,
  });
  const inbox = inboxOf(account.emailId);
  const chosen = newPassword();

  // 1. The mailed password is right, and the email is not verified yet.
  await signInThroughForm(page, account.emailId, account.mailedPassword);
  await expect(page).toHaveURL(/\/verify\?email=/);
  await page.getByRole('button', { name: 'Send code' }).click();
  await enterCode(page, codeIn(await inbox.next('verification code')), 'Verify email');
  await expect(page).toHaveURL(SIGN_IN);

  // 2. Signed in with the mailed password: held on the one screen.
  await fillSignIn(page, account.emailId, account.mailedPassword);
  await expect(page).toHaveURL(CHANGE_PASSWORD);
  await expect(
    page.getByRole('heading', { name: 'Choose your own password', level: 1 }),
  ).toBeVisible();

  // 3. A wrong current password is told at its field; the mailed one again is no new password.
  await page.getByRole('textbox', { name: 'Password from the email' }).fill(`${chosen}x`);
  await page.getByRole('textbox', { name: 'New password' }).fill(chosen);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('The current password is wrong')).toBeVisible();
  await expect(page).toHaveURL(CHANGE_PASSWORD);

  await page.getByRole('textbox', { name: 'Password from the email' }).fill(account.mailedPassword);
  await page.getByRole('textbox', { name: 'New password' }).fill(account.mailedPassword);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Choose a password other than the current one')).toBeVisible();

  // 4. The change ends the session: the sign-in page says so.
  await page.getByRole('textbox', { name: 'New password' }).fill(chosen);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(SIGN_IN);
  await expect(page.getByRole('status')).toHaveText(
    'Password changed. Sign in with your new password.',
  );

  // 5. The mailed password is none any more; the chosen one signs in, and nothing holds.
  await fillSignIn(page, account.emailId, account.mailedPassword);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Invalid credentials');
  await fillSignIn(page, account.emailId, chosen);
  await expect(page).toHaveURL(/\/$/);
});

test('"Log out" leaves the held screen, and the screen is closed to nobody signed in', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_mailed',
    emailVerified: true,
  });
  await signInThroughForm(page, account.username, account.mailedPassword);
  await expect(page).toHaveURL(CHANGE_PASSWORD);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(SIGN_IN);

  await page.goto(ROUTES.changePassword);
  await expect(page).toHaveURL(SIGN_IN);
});

test('a person who chose their password themselves is sent on from the screen', async ({
  page,
}) => {
  const participant = await seedParticipant({
    namePrefix: 'e2e_mailed',
    firstName: 'Own',
    lastName: 'Choice',
  });
  await signInThroughForm(page, participant.username, participant.password);
  await expect(page).toHaveURL(/\/$/);

  await page.goto(ROUTES.changePassword);

  await expect(page).toHaveURL(/\/$/);
});
