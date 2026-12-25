/**
 * One session per user, on the real backend: a sign-in elsewhere ends the older session, and
 * the browser that lost it says why and leads back to where the person was.
 */
import type { Browser, Page } from '@playwright/test';

import { fillSignIn, signInThroughForm } from './10-support';
import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';

const PROFILE = '/profile';
const ENDED_ELSEWHERE =
  'Session expired: you signed in from another device or browser, or your account was changed';

/** What the sign-in page says once, above its form, after a session ended. */
const notice = (page: Page) => page.locator('[data-slot="auth-notice"]');

/** A second browser of the same person: its own cookies, nothing shared with the first. */
async function signInElsewhere(browser: Browser, person: { username: string; password: string }) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signInThroughForm(page, person.username, person.password);
  await expect(page).toHaveURL(/\/$/);
  return { context, page };
}

test('a second sign-in ends the first, and the first browser says why', async ({
  page,
  browser,
}) => {
  const person = await seedParticipant({
    namePrefix: 'e2e_session',
    firstName: 'Asha',
    lastName: 'Rao',
  });
  await signInThroughForm(page, person.username, person.password);
  await expect(page).toHaveURL(/\/$/);
  await page.goto(PROFILE);
  await expect(page.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();

  const elsewhere = await signInElsewhere(browser, person);

  // The first browser learns it with its next request, and is told in the backend's sentence.
  await page.reload();
  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fprofile$/);
  await expect(notice(page)).toHaveText(ENDED_ELSEWHERE);
  await expect(page.getByRole('heading', { name: 'Asha Rao' })).toHaveCount(0);

  // The second browser is the one signed in.
  await elsewhere.page.goto(PROFILE);
  await expect(elsewhere.page.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();

  // Signing in again leads back to the page the person was on, and ends the other in turn.
  await fillSignIn(page, person.username, person.password);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Asha Rao' })).toBeVisible();

  await elsewhere.page.reload();
  await expect(elsewhere.page).toHaveURL(/\/sign-in\?callbackUrl=%2Fprofile$/);
  await expect(notice(elsewhere.page)).toHaveText(ENDED_ELSEWHERE);
  await elsewhere.context.close();
});

test('a save in the browser that lost its session is not made, and says why', async ({
  page,
  browser,
}) => {
  const person = await seedParticipant({
    namePrefix: 'e2e_session',
    firstName: 'Meera',
    lastName: 'Rao',
  });
  await signInThroughForm(page, person.username, person.password);
  await expect(page).toHaveURL(/\/$/);
  await page.goto(PROFILE);
  await expect(page.getByRole('textbox', { name: 'Last name' })).toHaveValue('Rao');

  const elsewhere = await signInElsewhere(browser, person);

  // No reload: the page still shows the form, and the save is what meets the ended session.
  await page.getByRole('textbox', { name: 'Last name' }).fill('Iyer');
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fprofile$/);
  await expect(notice(page)).toHaveText(ENDED_ELSEWHERE);
  await expect(page.getByText('Profile saved')).toHaveCount(0);

  // Nothing was saved: the other browser still reads the old name.
  await elsewhere.page.goto(PROFILE);
  await expect(elsewhere.page.getByRole('textbox', { name: 'Last name' })).toHaveValue('Rao');
  await elsewhere.context.close();
});
