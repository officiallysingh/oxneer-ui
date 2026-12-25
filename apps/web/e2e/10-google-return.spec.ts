/**
 * The return from Google, on the real backend. Google itself is not automated: each outcome is
 * opened by the address the backend redirects to (ui-status S6, design brief R5). The new
 * person's ticket is a real one, of an email proven by its code: the backend issues the same
 * kind for a Google email.
 */
import { uniqueName } from '@oxneer/api/testing';

import { API_URL } from '@/lib/api';
import { ROUTES } from '@/lib/routes';

import {
  accountMadeByAdministrator,
  askForSignInCode,
  enterCode,
  registrationTicketFor,
  signInThroughForm,
} from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { newPassword, seedParticipant } from './support/seed/users';

const RETURN = '/oidc-auth?authenticationMode=OIDC_LOGIN';
const GOOGLE_SIGN_IN = `${API_URL}/oauth2/authorization/google`;

test('"Continue with Google" on sign-in and sign-up leads to the backend, which sends on to Google', async ({
  page,
}) => {
  for (const screen of [ROUTES.signIn, '/signup']) {
    await page.goto(screen);
    await expect(page.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
      'href',
      GOOGLE_SIGN_IN,
    );
  }

  // Asked without following it: the test does not go to Google.
  const answer = await page.request.get(GOOGLE_SIGN_IN, { maxRedirects: 0 });
  expect(answer.status()).toBe(302);
  expect(new URL(answer.headers().location ?? '').host).toBe('accounts.google.com');
});

test('a new person: the details step with what Google gave, no code, registered and signed in', async ({
  page,
}) => {
  const username = uniqueName('e2e_google');
  const email = `${username}@oxneer.test`;
  const ticket = await registrationTicketFor(email);
  let codesAskedFor = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/verification-codes/generate'))
      codesAskedFor += 1;
  });

  const query = new URLSearchParams({
    authenticated: 'false',
    newUser: 'true',
    emailId: email,
    firstName: 'Asha',
    lastName: '',
    picture: '',
    registrationTicket: ticket,
  });
  await page.goto(`${RETURN}&${query}`);

  await expect(page.getByLabel('Email')).toHaveValue(email);
  // The ticket does not stay in the address, where the browser's history would keep it.
  await expect(page).toHaveURL(/\/oidc-auth$/);
  await expect(page.getByLabel('Email')).not.toBeEditable();
  await expect(page.getByLabel('First name')).toHaveValue('Asha');
  // Google gave no last name: the person types it.
  await expect(page.getByLabel('Last name')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Send code' })).toHaveCount(0);

  await page.getByLabel('Last name').fill('Rao');
  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByRole('textbox', { name: 'Password' }).fill(newPassword());
  const session = page.waitForResponse(
    (response) => response.url().endsWith('/api/v1/users/me/info') && response.status() === 200,
  );
  await page.getByRole('button', { name: 'Create account' }).click();

  await session;
  await expect(page).toHaveURL(/\/$/);
  expect(codesAskedFor).toBe(0);
});

test('a person with an account comes back signed in and goes on', async ({ page }) => {
  const participant = await seedParticipant({
    namePrefix: 'e2e_google',
    firstName: 'Gita',
    lastName: 'Back',
  });
  await signInThroughForm(page, participant.username, participant.password);
  await expect(page).toHaveURL(/\/$/);

  await page.goto(
    `${RETURN}&authenticated=true&username=${participant.username}&promptChangePassword=false`,
  );

  await expect(page).toHaveURL(/\/$/);
});

test('a session that is not held is not sent to the password change, whatever the address says', async ({
  page,
  seededAdministrator,
}) => {
  // A mailed password, and a session opened without it (here by a code, as Google's is).
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_google',
    emailVerified: true,
  });
  // The verification's code is a minute old at most: the sign-in code is of another kind.
  const inbox = inboxOf(account.emailId);
  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, account.username);
  await enterCode(page, codeIn(await inbox.next('sign-in code')), 'Sign in');
  await expect(page).toHaveURL(/\/$/);

  await page.goto(
    `${RETURN}&authenticated=true&username=${account.username}&promptChangePassword=true`,
  );

  await expect(page).toHaveURL(/\/$/);
});

test('"signed in" without a session is told, with the way back to sign in', async ({ page }) => {
  await page.goto(`${RETURN}&authenticated=true&username=nobody`);

  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'Sign-in with Google did not complete. Try again.',
  );
  await page.getByRole('link', { name: 'Back to sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
});

for (const [error, sentence] of [
  ['email-not-verified', 'Google has not verified this email address. Use another way to sign in.'],
  ['account-not-active', 'This account is not active. Contact your administrator.'],
  ['authentication-failed', 'Sign-in with Google did not complete. Try again.'],
] as const) {
  test(`error=${error} is told`, async ({ page }) => {
    await page.goto(`${RETURN}&authenticated=false&error=${error}`);

    await expect(page.getByRole('main').getByRole('alert')).toHaveText(sentence);
    await expect(page.getByRole('link', { name: 'Back to sign in' })).toBeVisible();
  });
}

test('an account whose email the platform has not verified goes to the verification screen', async ({
  page,
}) => {
  await page.goto(`${RETURN}&authenticated=false&error=account-email-not-verified`);

  await expect(page).toHaveURL(/\/verify$/);
  await expect(page.getByRole('heading', { name: 'Verify your email', level: 1 })).toBeVisible();
});

test('a ticket the backend no longer takes: "Continue with Google" again', async ({ page }) => {
  const username = uniqueName('e2e_google');
  const query = new URLSearchParams({
    authenticated: 'false',
    newUser: 'true',
    emailId: `${username}@oxneer.test`,
    firstName: 'Asha',
    lastName: 'Rao',
    picture: '',
    // Never issued: refused as a used or an old one is.
    registrationTicket: 'x'.repeat(43),
  });
  await page.goto(`${RETURN}&${query}`);

  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByRole('textbox', { name: 'Password' }).fill(newPassword());
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'Your sign-up took longer than 15 minutes. Continue with Google again.',
  );
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
});
