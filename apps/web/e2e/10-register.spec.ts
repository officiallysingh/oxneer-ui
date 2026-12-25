/**
 * Signing up on the real backend: the email proven by the code of its mail, the registration
 * with that proof's ticket, and the new person signed in (ui-status S4, design brief R4).
 */
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import {
  accountMadeByAdministrator,
  enterCode,
  newMobileNumber,
  signInThroughForm,
} from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { newPassword, seedParticipant } from './support/seed/users';

const SIGN_UP = '/signup';
const VERIFICATION_MAIL = 'verification code';
const REGISTER_PATH = '/api/v1/users/register';

interface NewPerson {
  username: string;
  email: string;
  mobileNo: string;
}

function newPerson(): NewPerson {
  const username = uniqueName('e2e_signup');
  // Ten digits that start as a mobile number does, new at every run.
  const mobileNo = newMobileNumber();
  return { username, email: `${username}@oxneer.test`, mobileNo };
}

/** The first two steps: the email, and the code of its mail. */
async function proveEmail(page: Page, email: string): Promise<void> {
  const inbox = inboxOf(email);
  await page.goto(SIGN_UP);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await enterCode(page, codeIn(await inbox.next(VERIFICATION_MAIL)), 'Verify email');
}

async function fillDetails(page: Page, person: NewPerson, password: string): Promise<void> {
  await page.getByLabel('First name').fill('Asha');
  await page.getByLabel('Last name').fill('Rao');
  await page.getByRole('textbox', { name: 'Username' }).fill(person.username);
  await page.getByRole('textbox', { name: 'Mobile number' }).fill(person.mobileNo);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
}

test.describe.serial('a new person signs up', () => {
  const person = newPerson();
  const password = newPassword();

  test('the email is proven, the details registered with its ticket, and the person is signed in', async ({
    page,
  }) => {
    const calls: string[] = [];
    let sentTicket = false;
    page.on('request', (request) => {
      if (request.method() === 'POST') calls.push(new URL(request.url()).pathname);
    });
    // Looked at on its way to the backend, and sent on unchanged.
    await page.route(`**${REGISTER_PATH}`, (route) => {
      sentTicket = typeof route.request().postDataJSON()?.registrationTicket === 'string';
      return route.continue();
    });

    await proveEmail(page, person.email);

    // The proven email is shown and fixed; the details come only now.
    await expect(page.getByLabel('Email')).toHaveValue(person.email);
    await expect(page.getByLabel('Email')).not.toBeEditable();
    await fillDetails(page, person, password);
    await expect(page.getByRole('img', { name: 'Username is available' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Mobile number is available' })).toBeVisible();

    const session = page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/users/me/info') && response.status() === 200,
    );
    await page.getByRole('button', { name: 'Create account' }).click();

    // Signed in at once, on the start page of a participant.
    await session;
    await expect(page).toHaveURL(/\/$/);
    expect(sentTicket).toBe(true);
    // One code, for the email. None for the mobile number.
    expect(calls.filter((path) => path.endsWith('/verification-codes/generate'))).toHaveLength(1);
    expect(calls.filter((path) => path.endsWith('/otp/generate'))).toHaveLength(0);
  });

  test('the new person signs in with what they chose, without verifying anything more', async ({
    page,
  }) => {
    await signInThroughForm(page, person.username, password);

    await expect(page).toHaveURL(/\/$/);
  });

  test('their username and mobile number are told as taken to the next person', async ({
    page,
  }) => {
    const next = newPerson();
    await proveEmail(page, next.email);

    await fillDetails(
      page,
      { ...next, username: person.username, mobileNo: person.mobileNo },
      password,
    );

    await expect(page.getByText('This username is taken')).toBeVisible();
    await expect(page.getByText('This mobile number is already registered')).toBeVisible();

    // Pressing the button anyway registers nobody.
    let registrations = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === REGISTER_PATH) registrations += 1;
    });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('textbox', { name: 'Username' })).toBeFocused();
    expect(registrations).toBe(0);

    // A name nobody may have.
    await page.getByRole('textbox', { name: 'Username' }).fill('system');
    await expect(page.getByText('This username is not available')).toBeVisible();
  });
});

test('a proof the backend no longer takes: back to the email, with the details kept for later', async ({
  page,
}) => {
  const person = newPerson();
  await proveEmail(page, person.email);
  await fillDetails(page, person, newPassword());
  await expect(page.getByRole('img', { name: 'Username is available' })).toBeVisible();

  // The request reaches the backend with another ticket than the proof gave: the backend's own
  // refusal, as for a ticket that is used up or older than 15 minutes.
  await page.route(`**${REGISTER_PATH}`, (route) => {
    const sent = route.request().postDataJSON();
    return route.continue({ postData: { ...sent, registrationTicket: 'x'.repeat(43) } });
  });
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'Your email verification has expired. Verify it again.',
  );
  await expect(page.getByLabel('Email')).toHaveValue(person.email);
  await expect(page.getByLabel('Email')).toBeEditable();
});

test('an email that has an account is told so, with the way to sign in', async ({
  page,
  seededAdministrator,
}) => {
  // An account nobody asked a code for yet: a second code within a minute would be refused.
  const account = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_signup',
    emailVerified: false,
  });

  await proveEmail(page, account.emailId);

  await expect(page.getByRole('status')).toContainText('This email already has an account.');
  await expect(page.getByRole('status').getByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    ROUTES.signIn,
  );
  await expect(page.getByRole('textbox', { name: 'Username' })).toHaveCount(0);
});

test('a visitor who has an account and is signed in is sent on from the sign-up', async ({
  page,
}) => {
  const participant = await seedParticipant({
    namePrefix: 'e2e_signup',
    firstName: 'Signed',
    lastName: 'In',
  });
  await signInThroughForm(page, participant.username, participant.password);
  await expect(page).toHaveURL(/\/$/);

  await page.goto(SIGN_UP);

  await expect(page).toHaveURL(/\/$/);
});
