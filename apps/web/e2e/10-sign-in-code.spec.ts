/**
 * Signing in with a one-time code, through the form, on the real backend: the code is read from
 * the mail the backend sent (ui-status S2, design brief R2).
 */
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import {
  accountMadeByAdministrator,
  askForSignInCode,
  enterCode,
  nextAnswerTo,
} from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { seedParticipant } from './support/seed/users';

const SIGN_IN_MAIL = 'sign-in code';
const WRONG_CODE = '000000';

function refusalOn(page: Page) {
  return page.getByRole('main').getByRole('alert');
}

function newParticipant(firstName: string) {
  return seedParticipant({ namePrefix: 'e2e_code', firstName, lastName: 'Coder' });
}

test('a code from the mail signs a person in', async ({ page }) => {
  const participant = await newParticipant('Cora');
  const inbox = inboxOf(participant.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, participant.username);

  await expect(page.getByRole('status')).toHaveText(
    `If ${participant.username} has an account, a code is on its way to its email.`,
  );
  // The minute before another code is counted down.
  await expect(page.getByRole('button', { name: /^Send again in \d+ s$/ })).toBeDisabled();

  await enterCode(page, codeIn(await inbox.next(SIGN_IN_MAIL)), 'Sign in');

  await expect(page).toHaveURL(new RegExp(`^http://localhost:3000${ROUTES.home}$`));
  await expect(page.getByRole('navigation').getByText('Cora Coder')).toBeVisible();
});

test('a wrong code is told, and the right one still signs in', async ({ page }) => {
  const participant = await newParticipant('Wren');
  const inbox = inboxOf(participant.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, participant.emailId);
  const code = codeIn(await inbox.next(SIGN_IN_MAIL));

  await enterCode(page, WRONG_CODE, 'Sign in');
  await expect(refusalOn(page)).toHaveText(
    'That code is not right. Check the email and try again.',
  );
  // A wrong code is no lost session: the person stays where they are.
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));

  await enterCode(page, code, 'Sign in');
  await expect(page.getByRole('navigation').getByText('Wren Coder')).toBeVisible();
});

test('a login name without an account gets the same answer, and a mobile number is not asked for', async ({
  page,
}) => {
  let codesAskedFor = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/otp/generate') codesAskedFor += 1;
  });

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, '9876543210');
  await expect(
    page.getByText('Codes are sent by email only. Enter your username or email.'),
  ).toBeVisible();
  expect(codesAskedFor).toBe(0);

  // A new name at every run: the backend counts the codes of a name, five an hour.
  const nobody = uniqueName('e2e_nobody');
  await page.getByLabel('Username or email').fill(nobody);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('status')).toHaveText(
    `If ${nobody} has an account, a code is on its way to its email.`,
  );
  expect(codesAskedFor).toBe(1);
});

test('a second code within the minute: the platform’s sentence, and the first code can be typed', async ({
  page,
}) => {
  const participant = await newParticipant('Tess');
  const inbox = inboxOf(participant.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, participant.username);
  const code = codeIn(await inbox.next(SIGN_IN_MAIL));

  // The page is opened again and knows nothing of the first code.
  await page.reload();
  await askForSignInCode(page, participant.username);

  await expect(refusalOn(page)).toHaveText(
    /^An OTP was sent recently\. You can request a new one after /,
  );
  await expect(page.getByRole('button', { name: /^Send again in \d+ s$/ })).toBeDisabled();

  await enterCode(page, code, 'Sign in');
  await expect(page.getByRole('navigation').getByText('Tess Coder')).toBeVisible();
});

test('the fifth wrong code blocks the login name, in the platform’s words', async ({ page }) => {
  const participant = await newParticipant('Bea');
  const inbox = inboxOf(participant.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, participant.username);
  const code = codeIn(await inbox.next(SIGN_IN_MAIL));

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await enterCode(page, WRONG_CODE, 'Sign in');
    await expect(refusalOn(page)).toHaveText(/^That code is not right/);
    // The refused digits are cleared for the next try.
    await expect(page.getByLabel('Code from the email')).toHaveValue('');
  }
  await enterCode(page, WRONG_CODE, 'Sign in');
  await expect(refusalOn(page)).toHaveText(/^Too many unsuccessful attempts\. Please retry after /);

  // The right code does not help any more. Its answer is waited for: the sentence is there already.
  const answerToTheRightCode = nextAnswerTo(page, '/login/otp');
  await enterCode(page, code, 'Sign in');
  expect((await answerToTheRightCode).status()).toBe(429);
  await expect(refusalOn(page)).toHaveText(/^Too many unsuccessful attempts\. Please retry after /);
  await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
});

test('someone with a mailed password signs in by code and is not sent to change it', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_code',
    emailVerified: true,
  });
  const inbox = inboxOf(account.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, account.username);
  await enterCode(page, codeIn(await inbox.next(SIGN_IN_MAIL)), 'Sign in');

  await expect(page).toHaveURL(new RegExp(`^http://localhost:3000${ROUTES.home}$`));
  await expect(page.getByRole('navigation').getByText('Signing In')).toBeVisible();
});

test('a right code for an unverified email leads to the verification screen', async ({
  page,
  seededAdministrator,
}) => {
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_code',
    emailVerified: false,
  });
  const inbox = inboxOf(account.emailId);

  await page.goto(ROUTES.signIn);
  await askForSignInCode(page, account.emailId);
  const toVerification = page.waitForURL(
    (url) => url.pathname === '/verify' && url.searchParams.get('email') === account.emailId,
  );
  await enterCode(page, codeIn(await inbox.next(SIGN_IN_MAIL)), 'Sign in');
  await toVerification;
});
