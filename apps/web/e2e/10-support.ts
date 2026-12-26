/**
 * What the specs of sign-in and account share: accounts an administrator made, in the states a
 * sign-in refuses, and the sign-in form itself. These specs sign in through the form, where every
 * other spec takes the session of an API client.
 */
import { createUser, sendVerificationCode, verifyEmailCode, type UserCreation } from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import { expect, type Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import { codeIn, inboxOf, passwordIn } from './support/mail';
import { type ApiSession, visitorSession } from './support/session';

/** The mail of every account stays on this machine; the domain does not exist. */
const MAIL_DOMAIN = 'oxneer.test';

/** An account before its first sign-in: what the backend mailed is still the password. */
export interface MailedAccount {
  username: string;
  emailId: string;
  mailedPassword: string;
}

interface NewAccount {
  /** The start of the username: lowercase letters, at most one underscore, no dot. */
  namePrefix: string;
  /** Whether the person has proven the email. An administrator's new account starts without. */
  emailVerified: boolean;
  /** The states an administrator can give an account at its creation. */
  flags?: Pick<
    UserCreation,
    'enabled' | 'accountNonLocked' | 'accountNonExpired' | 'credentialsNonExpired'
  >;
}

/** An account as an administrator creates it: the backend mails the password. */
export async function accountMadeByAdministrator(
  administrator: ApiSession,
  { namePrefix, emailVerified, flags = {} }: NewAccount,
): Promise<MailedAccount> {
  const username = uniqueName(namePrefix);
  const emailId = `${username}@${MAIL_DOMAIN}`;
  const inbox = inboxOf(emailId);

  await createUser(administrator.api, {
    username,
    emailId,
    firstName: 'Signing',
    lastName: 'In',
    ...flags,
  });
  const mailedPassword = passwordIn(await inbox.next('Welcome'));

  if (emailVerified) {
    const visitor = visitorSession();
    await visitor.api.POST('/api/v1/verification-codes/generate', { body: { subject: emailId } });
    const code = codeIn(await inbox.next('verification code'));
    await visitor.api.POST('/api/v1/verification-codes/verify', {
      body: { subject: emailId, code },
    });
  }
  return { username, emailId, mailedPassword };
}

/** Fills the sign-in form and sends it. The page must show the form already. */
export async function fillSignIn(page: Page, loginName: string, password: string): Promise<void> {
  await page.getByLabel('Username, email or mobile number').fill(loginName);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Opens the sign-in page and signs in through the form. */
export async function signInThroughForm(
  page: Page,
  loginName: string,
  password: string,
): Promise<void> {
  await page.goto(ROUTES.signIn);
  await fillSignIn(page, loginName, password);
}

/** Chooses the one-time code on the sign-in page and asks for one. The page must show the form already. */
export async function askForSignInCode(page: Page, loginName: string): Promise<void> {
  const loginNameOfCodeForm = page.getByLabel('Username or email');
  // A click before the page's script has taken the page over does nothing, and on a machine that
  // runs several lanes a page is that slow now and then. So the choice is made until it is followed.
  await expect(async () => {
    if (!(await loginNameOfCodeForm.isVisible())) {
      await page
        .getByRole('button', { name: 'Sign in with a one-time code' })
        .click({ timeout: 2_000 });
    }
    await expect(loginNameOfCodeForm).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await loginNameOfCodeForm.fill(loginName);
  await page.getByRole('button', { name: 'Send code' }).click();
}

/** Types the six digits into the code entry and sends them with the button named. */
export async function enterCode(page: Page, code: string, submit: string): Promise<void> {
  await page.getByLabel('Code from the email').fill(code);
  await page.getByRole('button', { name: submit, exact: true }).click();
}

/**
 * Proves an email nobody has by the code of its mail, as the sign-up does, and answers the
 * registration ticket. A return from Google brings a ticket of the same kind.
 */
export async function registrationTicketFor(email: string): Promise<string> {
  const { api } = visitorSession();
  const inbox = inboxOf(email);
  await sendVerificationCode(api, email);
  const code = codeIn(await inbox.next('verification code'));
  const { registrationTicket } = await verifyEmailCode(api, { email, code });
  if (registrationTicket === null) throw new Error(`${email} has an account: there is no ticket.`);
  return registrationTicket;
}

/**
 * The backend's next answer to a POST whose path ends so. Asked for before the click and awaited
 * after it: a sentence that an earlier refusal left on the page is then not taken for the new one.
 */
export function nextAnswerTo(page: Page, pathEnd: string) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(pathEnd),
  );
}

/**
 * Ten digits that start as a mobile number does, by chance and not by the clock: two tests that
 * run in the same millisecond must not get the same one, and the database keeps every number.
 */
export function newMobileNumber(): string {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  return `9${digits}`;
}
