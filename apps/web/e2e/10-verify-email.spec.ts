/**
 * Verifying the email of an account an administrator made, without a session, on the real
 * backend: from the refused sign-in to the code of the mail and back to the sign-in
 * (ui-status S5, design brief R3).
 */
import { ROUTES } from '@/lib/routes';

import { accountMadeByAdministrator, enterCode, fillSignIn } from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';

const VERIFICATION_MAIL = 'verification code';

test('a refused sign-in leads to the code, and the verified person signs in', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_verify',
    emailVerified: false,
  });
  const inbox = inboxOf(account.emailId);
  const sessionCalls: number[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === '/api/v1/users/me/info') {
      sessionCalls.push(response.status());
    }
  });

  // The right password, and the email is not verified.
  await page.goto(ROUTES.signIn);
  await fillSignIn(page, account.emailId, account.mailedPassword);

  await expect(page).toHaveURL(/\/verify\?email=/);
  await expect(page.getByRole('heading', { name: 'Verify your email', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(account.emailId);

  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('status')).toHaveText(`A code is on its way to ${account.emailId}.`);
  await enterCode(page, codeIn(await inbox.next(VERIFICATION_MAIL)), 'Verify email');

  // Verifying signs nobody in: back to the sign-in, which says what happened. No mobile step.
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
  await expect(page.getByRole('status')).toHaveText('Email verified. Sign in to continue.');
  expect(sessionCalls.every((status) => status === 401)).toBe(true);

  // Now the password signs in. It was mailed, so it is changed first.
  await fillSignIn(page, account.emailId, account.mailedPassword);
  await expect(page).toHaveURL(new RegExp(`${ROUTES.changePassword}$`));
});

test('a person who signed in with a username is asked for the email', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_verify',
    emailVerified: false,
  });
  const inbox = inboxOf(account.emailId);

  await page.goto(`${ROUTES.signIn}?callbackUrl=%2Fprofile`);
  await fillSignIn(page, account.username, account.mailedPassword);

  await expect(page).toHaveURL(/\/verify\?callbackUrl=%2Fprofile$/);
  await expect(page.getByLabel('Email')).toHaveValue('');

  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('Enter the email of your account')).toBeVisible();

  await page.getByLabel('Email').fill(account.emailId);
  await page.getByRole('button', { name: 'Send code' }).click();
  await enterCode(page, codeIn(await inbox.next(VERIFICATION_MAIL)), 'Verify email');

  // The page the sign-in was heading for is still named.
  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fprofile$/);
});

test('a wrong code is told on this screen, and is no lost session', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_verify',
    emailVerified: false,
  });
  const inbox = inboxOf(account.emailId);

  await page.goto(`/verify?email=${encodeURIComponent(account.emailId)}`);
  await page.getByRole('button', { name: 'Send code' }).click();
  const code = codeIn(await inbox.next(VERIFICATION_MAIL));

  await enterCode(page, '000000', 'Verify email');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'That code is not right. Check the email and try again.',
  );
  await expect(page).toHaveURL(/\/verify\?email=/);
  await expect(page.getByText(/session expired/i)).toHaveCount(0);
  await expect(page.getByLabel('Code from the email')).toHaveValue('');

  await enterCode(page, code, 'Verify email');
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
  await expect(page.getByRole('status')).toHaveText('Email verified. Sign in to continue.');
});

test('an email no account uses is verified and told, with the way to sign up', async ({ page }) => {
  const email = `e2e_noaccount_${Date.now()}@oxneer.test`;
  const inbox = inboxOf(email);

  await page.goto('/verify');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await enterCode(page, codeIn(await inbox.next(VERIFICATION_MAIL)), 'Verify email');

  await expect(page.getByRole('status')).toHaveText(
    `${email} is verified, but no account uses it.`,
  );
  await expect(page.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/signup');
});
