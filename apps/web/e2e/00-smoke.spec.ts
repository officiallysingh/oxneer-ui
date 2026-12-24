/**
 * The ground the other specs stand on: the real backend answers, the browser gets the session an
 * API client already has, and the mail the backend sends can be read.
 */
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { codeIn, inboxOf } from './support/mail';
import { userOf } from './support/session';

const PASSWORD_FIELD = { name: 'Password', exact: true } as const;

test('the seeded administrator opens the admin console without the sign-in form', async ({
  page,
  seededAdministrator,
  browseAs,
}) => {
  await browseAs(seededAdministrator);

  await page.goto(ROUTES.admin);

  await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await expect(page.getByLabel(PASSWORD_FIELD.name, PASSWORD_FIELD)).toHaveCount(0);
});

test('the browser and the seed share one session, and it lives on for both', async ({
  page,
  seededAdministrator,
  browseAs,
}) => {
  const administrator = await userOf(seededAdministrator);
  await browseAs(seededAdministrator);

  await page.goto(ROUTES.admin);

  await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible();
  // The account button of the top bar names who the page is signed in as.
  await expect(
    page.getByRole('button', { name: new RegExp(administrator.username) }),
  ).toBeVisible();
  // The page's script reads the CSRF token it needs for a change; the session cookie it cannot read.
  const readableCookies = await page.evaluate(() => document.cookie);
  expect(readableCookies).toContain('XSRF-TOKEN=');
  expect(readableCookies).not.toContain('JSESSIONID');
  await expect(userOf(seededAdministrator)).resolves.toMatchObject({
    username: administrator.username,
  });
});

test('without a session the admin console leads to the sign-in form', async ({ page }) => {
  await page.goto(ROUTES.admin);

  await expect(page.getByLabel(PASSWORD_FIELD.name, PASSWORD_FIELD)).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=/);
});

test('a mail the backend sends is read from the mail sink', async ({ visitor }) => {
  const address = `e2e.smoke.${Date.now()}@oxneer.test`;
  const inbox = inboxOf(address);

  await visitor.api.POST('/api/v1/verification-codes/generate', { body: { subject: address } });

  const mail = await inbox.next('verification code');
  expect(mail.to).toBe(address);
  // What a person reads, without the markup and the wrapping of the message.
  expect(mail.text).not.toMatch(/Content-Type|=[0-9A-F]{2}|<\w|&nbsp;/);

  // The code is the one the backend sent: it takes it.
  const { data: verified } = await visitor.api.POST('/api/v1/verification-codes/verify', {
    body: { subject: address, code: codeIn(mail) },
  });
  expect(verified?.registrationTicket).toEqual(expect.any(String));
});
