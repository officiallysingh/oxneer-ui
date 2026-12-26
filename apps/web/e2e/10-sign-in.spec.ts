/**
 * Signing in with a password, through the form, on the real backend: where a person lands, and
 * what each refusal says (ui-status S1, design brief R1).
 */
import type { Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import {
  accountMadeByAdministrator,
  fillSignIn,
  nextAnswerTo,
  signInThroughForm,
} from './10-support';
import { appAddress } from './support/app-url';
import { expect, test } from './support/fixtures';
import { AUCTIONS_ADMIN_ROLE, seedParticipant, seedStaffUser } from './support/seed/users';

const WRONG_PASSWORD = 'Wrong1x';

/** The form's own word about a refused sign-in. The page holds other live regions (toasts, the route announcer). */
function refusalOn(page: Page) {
  return page.getByRole('main').getByRole('alert');
}

test.describe('where a sign-in leads', () => {
  test('a participant lands on the home page, with no detour for a mobile number', async ({
    page,
  }) => {
    // Registered without a mobile number: `mobileNoVerified` is false, and nothing can verify it.
    const participant = await seedParticipant({
      namePrefix: 'e2e_signin',
      firstName: 'Pia',
      lastName: 'Participant',
    });

    await signInThroughForm(page, participant.username, participant.password);

    await expect(page).toHaveURL(appAddress(ROUTES.home));
    await expect(page.getByRole('navigation').getByText('Pia Participant')).toBeVisible();
  });

  test('a person signs in with their email as well', async ({ page }) => {
    const participant = await seedParticipant({
      namePrefix: 'e2e_signin',
      firstName: 'Eli',
      lastName: 'Email',
    });

    await signInThroughForm(page, participant.emailId, participant.password);

    await expect(page.getByRole('navigation').getByText('Eli Email')).toBeVisible();
  });

  test('someone who runs auctions lands in the admin, and a page that asked for the sign-in gets them back', async ({
    page,
    seededAdministrator,
  }) => {
    const auctioneer = await seedStaffUser(seededAdministrator, {
      namePrefix: 'e2e_signin',
      firstName: 'Ada',
      lastName: 'Auctioneer',
      role: AUCTIONS_ADMIN_ROLE,
    });

    // A page of the admin, opened without a session, asks for the sign-in and names itself.
    await page.goto(`${ROUTES.admin}/auctions`);
    await expect(page).toHaveURL(/\/sign-in\?callbackUrl=%2Fadmin%2Fauctions$/);

    // The page to come back to is taken as it is named, its query included.
    await page.goto(
      `${ROUTES.signIn}?callbackUrl=${encodeURIComponent('/admin/auctions?status=live')}`,
    );
    await fillSignIn(page, auctioneer.username, auctioneer.password);

    await expect(page).toHaveURL(/\/admin\/auctions\?status=live$/);
    await expect(page.getByRole('heading', { name: 'Auctions', level: 1 })).toBeVisible();
  });

  test('an address that leaves this site is not followed', async ({
    page,
    seededAdministrator,
  }) => {
    const auctioneer = await seedStaffUser(seededAdministrator, {
      namePrefix: 'e2e_signin',
      firstName: 'Ada',
      lastName: 'Auctioneer',
      role: AUCTIONS_ADMIN_ROLE,
    });

    await page.goto(`${ROUTES.signIn}?callbackUrl=${encodeURIComponent('//elsewhere.test/admin')}`);
    await fillSignIn(page, auctioneer.username, auctioneer.password);

    // Their own start: the first admin area they may open.
    await expect(page).toHaveURL(appAddress(`${ROUTES.admin}/auctions`));
  });
});

test.describe('a refused sign-in says why', () => {
  test('a wrong password and an unknown login name get the same sentence', async ({ page }) => {
    const participant = await seedParticipant({
      namePrefix: 'e2e_signin',
      firstName: 'Pia',
      lastName: 'Participant',
    });
    const sentence = 'Invalid credentials. Check what you typed and try again.';

    await signInThroughForm(page, participant.username, WRONG_PASSWORD);
    await expect(refusalOn(page)).toHaveText(sentence);
    await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));

    // The answer to this attempt is waited for: the sentence of the first one is still there.
    const answerForNobody = nextAnswerTo(page, '/login');
    await fillSignIn(page, 'nobody_of_this_name', WRONG_PASSWORD);
    expect((await answerForNobody).status()).toBe(401);
    await expect(refusalOn(page)).toHaveText(sentence);

    // The form is still there to try again, and the right password signs in.
    await fillSignIn(page, participant.username, participant.password);
    await expect(page.getByRole('navigation').getByText('Pia Participant')).toBeVisible();
  });

  const REFUSED = [
    {
      state: 'disabled',
      flags: { enabled: false },
      sentence: 'This account is disabled. Contact your administrator.',
    },
    {
      state: 'locked',
      flags: { accountNonLocked: false },
      sentence: 'This account is locked. Contact your administrator.',
    },
    {
      state: 'expired',
      flags: { accountNonExpired: false },
      sentence: 'This account has expired. Contact your administrator.',
    },
    {
      state: 'with an expired password',
      flags: { credentialsNonExpired: false },
      sentence: 'Your password has expired. Contact your administrator.',
    },
  ] as const;

  for (const { state, flags, sentence } of REFUSED) {
    test(`an account that is ${state}`, async ({ page, seededAdministrator }) => {
      const account = await accountMadeByAdministrator(seededAdministrator, {
        namePrefix: 'e2e_refused',
        emailVerified: true,
        flags,
      });

      await signInThroughForm(page, account.username, account.mailedPassword);

      await expect(refusalOn(page)).toHaveText(sentence);
      await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
      await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
    });
  }

  test('an email that is not verified leads to the verification screen, with the email typed', async ({
    page,
    seededAdministrator,
  }) => {
    const account = await accountMadeByAdministrator(seededAdministrator, {
      namePrefix: 'e2e_unverified',
      emailVerified: false,
    });

    await page.goto(ROUTES.signIn);
    const toVerification = page.waitForURL(
      (url) => url.pathname === '/verify' && url.searchParams.get('email') === account.emailId,
    );
    await fillSignIn(page, account.emailId, account.mailedPassword);
    await toVerification;
  });

  test('a wrong password for an unverified email says nothing of the email', async ({
    page,
    seededAdministrator,
  }) => {
    const account = await accountMadeByAdministrator(seededAdministrator, {
      namePrefix: 'e2e_unverified',
      emailVerified: false,
    });

    await signInThroughForm(page, account.emailId, WRONG_PASSWORD);

    await expect(refusalOn(page)).toHaveText(
      'Invalid credentials. Check what you typed and try again.',
    );
    await expect(page).toHaveURL(new RegExp(`${ROUTES.signIn}$`));
  });
});
