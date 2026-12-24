/**
 * The seed of users and listings: each is made through the API of the real backend, and the
 * browser of a test takes over the session the seed already has.
 */
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { AUCTIONS_ADMIN_ROLE } from './support/seed/users';
import { userOf } from './support/session';

const PASSWORD_FIELD = { name: 'Password', exact: true } as const;

test('the seeded auctioneer has the role of an auctioneer and opens the admin console', async ({
  page,
  seed,
  browseAs,
}) => {
  const auctioneer = await seed.auctioneer();

  const account = await userOf(auctioneer.session);
  expect(account.username).toBe(auctioneer.username);
  expect(account.roles).toContain(AUCTIONS_ADMIN_ROLE);
  // The mailed password is replaced, so the app does not send the user to the password change.
  expect(account.promptChangePassword).toBe(false);

  await browseAs(auctioneer.session);
  await page.goto(ROUTES.admin);

  await expect(page.getByRole('button', { name: new RegExp(auctioneer.username) })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\//);
  await expect(page.getByLabel(PASSWORD_FIELD.name, PASSWORD_FIELD)).toHaveCount(0);
});

test('a worker has one auctioneer and two participants, each made once', async ({ seed }) => {
  const [auctioneer, sameAuctioneer] = await Promise.all([seed.auctioneer(), seed.auctioneer()]);
  const [first, second] = await seed.participants();
  const [firstAgain] = await seed.participants();

  expect(sameAuctioneer.username).toBe(auctioneer.username);
  expect(firstAgain.username).toBe(first.username);
  expect(new Set([auctioneer.username, first.username, second.username]).size).toBe(3);
});

test('a seeded participant is signed in, has no role of the staff and opens the profile', async ({
  page,
  seed,
  browseAs,
}) => {
  const [participant] = await seed.participants();

  const account = await userOf(participant.session);
  expect(account.username).toBe(participant.username);
  expect(account.emailId).toBe(participant.emailId);
  expect(account.roles).not.toContain(AUCTIONS_ADMIN_ROLE);

  await browseAs(participant.session);
  await page.goto('/profile');

  await expect(page.getByRole('heading', { name: 'Bela Bidder' })).toBeVisible();
});

test('a seeded listing is on the backend, a new one for each call', async ({
  seed,
  seededAdministrator,
}) => {
  const [first, second] = await Promise.all([seed.listing(), seed.listing()]);

  expect(second.id).not.toBe(first.id);
  const { data: read } = await seededAdministrator.api.GET('/api/v1/listings/{id}', {
    params: { path: { id: first.id } },
  });
  expect(read?.name).toBe(first.name);
});
