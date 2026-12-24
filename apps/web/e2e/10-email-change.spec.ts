/**
 * A person changes their own email, on the real backend: the new address waits until its code is
 * entered while signed in, and only then it is the account's email (ui-status S8.3, design brief
 * R7 "Changing the email").
 */
import { uniqueName } from '@oxneer/api/testing';
import type { Page } from '@playwright/test';

import { accountMadeByAdministrator, enterCode, fillSignIn } from './10-support';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { seedParticipant } from './support/seed/users';
import { giveSessionTo, signedInSession, userOf } from './support/session';

const PROFILE = '/profile';
const VERIFY = 'Verify new email';

/** An address of this run that no account has. Its mail stays on this machine. */
const newAddress = () => `${uniqueName('e2e_newmail')}@oxneer.test`;
const wrongCodeFor = (code: string) => (code === '000000' ? '111111' : '000000');

async function participant(firstName: string) {
  const person = await seedParticipant({ namePrefix: 'e2e_email', firstName, lastName: 'Rao' });
  const session = await signedInSession(person);
  return { person, session, email: (await userOf(session)).emailId };
}

async function askToChangeTo(page: Page, address: string) {
  await page.getByRole('button', { name: 'Change email' }).click();
  await page.getByRole('textbox', { name: 'New email' }).fill(address);
  await page.getByRole('button', { name: 'Save and send code' }).click();
  await expect(page.getByText('is waiting for verification')).toContainText(address);
}

test('the new email waits, a wrong code keeps the session, the right one changes it and signs out', async ({
  page,
  context,
}) => {
  const { person, session, email } = await participant('Asha');
  await giveSessionTo(context, session);
  const next = newAddress();
  const inbox = inboxOf(next);

  await page.goto(PROFILE);
  await askToChangeTo(page, next);

  // Nothing changed yet: the account keeps its email, the new one waits.
  await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveValue(email);
  expect(await userOf(session)).toMatchObject({ emailId: email, pendingEmailId: next });
  const code = codeIn(await inbox.next('verification code'));

  // It still waits after a reload, and opening the page mails nothing.
  await page.reload();
  await expect(page.getByText('is waiting for verification')).toContainText(next);

  await enterCode(page, wrongCodeFor(code), VERIFY);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('That code is not right');
  expect((await userOf(session)).emailId).toBe(email);

  await enterCode(page, code, VERIFY);
  await expect(page).toHaveURL(/\/sign-in\?/);
  await expect(page.getByRole('status')).toHaveText(
    'Email changed successfully. Sign in again with your new email',
  );

  // The old address is no login name any more; the new one is, and leads back to the profile.
  await fillSignIn(page, email, person.password);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Invalid credentials');
  await fillSignIn(page, next, person.password);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveValue(next);
  await expect(page.getByRole('button', { name: 'Change email' })).toBeVisible();
});

test('"Cancel change" withdraws the new address', async ({ page, context }) => {
  const { session, email } = await participant('Kiran');
  await giveSessionTo(context, session);
  const next = newAddress();

  await page.goto(PROFILE);
  await askToChangeTo(page, next);
  await page.getByRole('button', { name: 'Cancel change' }).click();

  await expect(page.getByText('Email change cancelled')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change email' })).toBeVisible();
  const account = await userOf(session);
  expect(account.emailId).toBe(email);
  expect(account.pendingEmailId ?? null).toBeNull();
});

test('an address another account has is told only after its code, and the email stays', async ({
  page,
  context,
  seededAdministrator,
}) => {
  const other = await accountMadeByAdministrator(seededAdministrator, {
    namePrefix: 'e2e_emailtaken',
    emailVerified: false,
  });
  const { session, email } = await participant('Meera');
  await giveSessionTo(context, session);
  const inbox = inboxOf(other.emailId);

  await page.goto(PROFILE);
  // Saving it says nothing about whose it is.
  await askToChangeTo(page, other.emailId);
  await enterCode(page, codeIn(await inbox.next('verification code')), VERIFY);

  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Another account has taken this email address since you asked for the change',
  );
  await expect(page).toHaveURL(/\/profile$/);
  expect((await userOf(session)).emailId).toBe(email);
});
