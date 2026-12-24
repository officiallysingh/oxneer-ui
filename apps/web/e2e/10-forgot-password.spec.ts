/**
 * A forgotten password on the real backend: the code of the mail, the new password, and the
 * sign-in with it (ui-status S3, design brief R9).
 */
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import { enterCode, fillSignIn } from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { newPassword, seedParticipant } from './support/seed/users';

const FORGOT_PASSWORD = '/forgot-password';
const RECOVERY_MAIL = 'password recovery code';
const PLATFORM_ANSWER =
  'If this username or email has an account, a code to set a new password was sent to its email.';
const CHANGED = 'Password changed successfully. Sign in with your new password';

const newParticipant = (firstName: string) =>
  seedParticipant({ namePrefix: 'e2e_forgot', firstName, lastName: 'Forgot' });

async function askForCode(page: Page, loginName: string): Promise<void> {
  await page.getByLabel('Email or username').fill(loginName);
  await page.getByRole('button', { name: 'Send code' }).click();
}

test('from the sign-in page: a code, a new password, and the sign-in with it', async ({ page }) => {
  const person = await newParticipant('Fay');
  const inbox = inboxOf(person.emailId);
  const chosen = newPassword();

  await page.goto(ROUTES.signIn);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page).toHaveURL(new RegExp(`${FORGOT_PASSWORD}$`));

  await askForCode(page, person.emailId);
  await expect(page.getByRole('status')).toHaveText(PLATFORM_ANSWER);
  await page.getByRole('textbox', { name: 'New password' }).fill(chosen);
  await enterCode(page, codeIn(await inbox.next(RECOVERY_MAIL)), 'Set new password');

  // Nobody is signed in by it: the sign-in page says what happened.
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
  await expect(page.getByRole('status')).toHaveText(CHANGED);

  // The password of before is no longer one, the new one signs in.
  await fillSignIn(page, person.username, person.password);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Invalid credentials');
  await fillSignIn(page, person.username, chosen);
  await expect(page).toHaveURL(/\/$/);
});

test('a name nobody has and a mobile number get the same answer and the same next step', async ({
  page,
}) => {
  // New at every run: the backend counts the codes of a login name, five an hour.
  const mobileNumber = `9${String(Date.now()).slice(-9)}`;
  for (const loginName of [uniqueName('e2e_nobody'), mobileNumber]) {
    await page.goto(FORGOT_PASSWORD);
    await askForCode(page, loginName);

    await expect(page.getByRole('status')).toHaveText(PLATFORM_ANSWER);
    await expect(page.getByLabel('Code from the email')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'New password' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  }
});

test('a wrong code is told on this screen, and the right one still sets the password', async ({
  page,
}) => {
  const person = await newParticipant('Wim');
  const inbox = inboxOf(person.emailId);
  const chosen = newPassword();

  await page.goto(FORGOT_PASSWORD);
  await askForCode(page, person.username);
  const code = codeIn(await inbox.next(RECOVERY_MAIL));

  await page.getByRole('textbox', { name: 'New password' }).fill(chosen);
  await enterCode(page, '000000', 'Set new password');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'This code is not correct or has expired. Ask for a new code and try again',
  );
  await expect(page).toHaveURL(new RegExp(`${FORGOT_PASSWORD}$`));
  await expect(page.getByText(/session expired/i)).toHaveCount(0);
  // The refused digits are gone, the new password is still there.
  await expect(page.getByLabel('Code from the email')).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'New password' })).toHaveValue(chosen);

  await enterCode(page, code, 'Set new password');
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
  await expect(page.getByRole('status')).toHaveText(CHANGED);
});

test('a new password that breaks the rule is told at its field and asks nothing of the backend', async ({
  page,
}) => {
  const person = await newParticipant('Rue');
  let recoveries = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/users/password-recovery') recoveries += 1;
  });

  await page.goto(FORGOT_PASSWORD);
  await askForCode(page, person.username);
  await page.getByRole('textbox', { name: 'New password' }).fill('short');
  await enterCode(page, '123456', 'Set new password');

  await expect(page.getByText(/^Password must be 6–12 characters/)).toBeVisible();
  await expect(page.getByLabel('Code from the email')).toHaveValue('123456');
  expect(recoveries).toBe(0);
});
