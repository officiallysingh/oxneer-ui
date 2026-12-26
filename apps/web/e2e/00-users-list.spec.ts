/**
 * The users list on the real backend: it loads, filters, turns pages, sorts by the four
 * properties the backend allows, and shows a user created elsewhere without a reload.
 */
import { readFile } from 'node:fs/promises';

import { listUsers, type Page as PageOf, type User } from '@oxneer/api';
import type { Page, Response } from '@playwright/test';

import { EXPORT_LIMIT } from '@/app/(admin)/admin/users/_lib/export-users';
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';
import { seedParticipant } from './support/seed/users';

const USERS = `${ROUTES.admin}/users`;
const SEARCH = 'Search username, name, email or phone';
/** A read of the list itself: not of one user, not of the signed-in user. */
function isListRead(response: Response): boolean {
  return new URL(response.url()).pathname === '/api/v1/users';
}

/** The read behind the "All" tab: one user asked for, and no filter. */
function isCountOfAll(response: Response): boolean {
  const asked = [...new URL(response.url()).searchParams.keys()].sort();
  return isListRead(response) && asked.join() === 'page,size' && paramOf(response, 'size') === '1';
}

function paramOf(response: Response, name: string): string | null {
  return new URL(response.url()).searchParams.get(name);
}

/** The answer to the page's own read of a page of rows, sorted first by `sort`. */
async function rowsReadWith(page: Page, sort: string, act: () => Promise<void>) {
  const read = page.waitForResponse(
    (response) => isListRead(response) && paramOf(response, 'sort') === sort,
  );
  await act();
  return (await (await read).json()) as PageOf<User>;
}

function usernamesShown(page: Page) {
  return page.locator('tbody').getByText(/^@\S+$/);
}

async function expectRowsOf(page: Page, answer: PageOf<User>) {
  await expect(usernamesShown(page)).toHaveText(answer.content.map((user) => `@${user.username}`));
}

async function search(page: Page, phrase: string) {
  await page.getByLabel(SEARCH).fill(phrase);
  await page.getByLabel(SEARCH).press('Enter');
}

function noUsersMatch(page: Page) {
  // The table keeps a second copy of each state for the phone's layout, hidden on a wide screen.
  return page.getByText('No users match these filters').filter({ visible: true });
}

async function sortBy(page: Page, option: string) {
  await page.getByRole('button', { name: /^Sorted by/ }).click();
  await page.getByRole('menuitemradio', { name: option }).click();
}

function randomLetters(count: number): string {
  return Array.from({ length: count }, () =>
    String.fromCharCode(97 + Math.floor(Math.random() * 26)),
  ).join('');
}

test.beforeEach(async ({ seededAdministrator, browseAs }) => {
  await browseAs(seededAdministrator);
});

test('the list shows a page of the backend’s users and turns to the next', async ({ page }) => {
  const countOfAll = page.waitForResponse(isCountOfAll);
  await page.goto(USERS);

  await expect(usernamesShown(page)).toHaveCount(16);
  await expect(page.getByText(/Showing 1–16 of \d+ users/)).toBeVisible();
  const all = (await (await countOfAll).json()) as PageOf<User>;
  await expect(page.getByRole('tab', { name: /^All/ })).toContainText(
    String(all.page.totalRecords),
  );

  // No user of the first page comes again on the second. A user created between the two reads
  // moves the pages by one, so the two are then read once more.
  await expect(async () => {
    await page.goto(USERS);
    await expect(usernamesShown(page)).toHaveCount(16);
    const firstPage = await usernamesShown(page).allTextContents();

    await page.getByRole('button', { name: 'Next page' }).click();

    await expect(page.getByText(/Showing 17–32 of \d+ users/)).toBeVisible();
    await expect(usernamesShown(page).first()).not.toHaveText(firstPage[0] ?? '');
    const secondPage = await usernamesShown(page).allTextContents();
    expect(secondPage).toHaveLength(16);
    expect(secondPage.filter((username) => firstPage.includes(username))).toEqual([]);
  }).toPass({ timeout: 45_000 });

  await page.getByLabel('Rows per page').selectOption('32');

  // Another page size begins at the first page again.
  await expect(page.getByText(/Showing 1–32 of \d+ users/)).toBeVisible();
  await expect(usernamesShown(page)).toHaveCount(32);
});

test('a search, a status tab and a role narrow the list, and clearing brings it back', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const [participant] = await seed.participants();
  const auctioneer = await seed.auctioneer();
  await page.goto(USERS);
  await expect(usernamesShown(page)).toHaveCount(16);

  await search(page, participant.username);

  await expect(usernamesShown(page)).toHaveText([`@${participant.username}`]);
  await expect(page).toHaveURL(new RegExp(`phrases=${participant.username}`));

  await page.getByRole('tab', { name: /^Disabled/ }).click();

  await expect(noUsersMatch(page)).toBeVisible();
  await expect(page).toHaveURL(/enabled=false/);

  await page.getByRole('button', { name: 'Clear all filters' }).click();

  await expect(usernamesShown(page)).toHaveCount(16);
  await expect(page).toHaveURL(new RegExp(`${USERS}$`));

  await page.getByRole('button', { name: 'Roles' }).click();
  await page.getByRole('option', { name: /Auctions Admin/ }).click();
  await page.keyboard.press('Escape');
  await search(page, auctioneer.username);

  // The auctioneer holds the role, so the role and the name together still find them.
  await expect(usernamesShown(page)).toHaveText([`@${auctioneer.username}`]);
  const role = new URL(page.url()).searchParams.get('roles') ?? '';
  const sameFromTheBackend = await listUsers(seededAdministrator.api, {
    roles: [role],
    phrases: [auctioneer.username],
  });
  expect(sameFromTheBackend.content.map((user) => user.username)).toEqual([auctioneer.username]);

  // The participant does not hold it.
  await page.getByRole('button', { name: `Remove ${auctioneer.username}` }).click();
  await search(page, participant.username);
  await expect(noUsersMatch(page)).toBeVisible();
});

test('the list sorts by each of the four properties the backend allows', async ({ page }) => {
  await page.goto(USERS);
  await expect(usernamesShown(page)).toHaveCount(16);

  // The list opens sorted by first name, as the backend sorts it by itself.
  await expect(page.getByRole('button', { name: 'Sorted by first name' })).toBeVisible();

  for (const [option, property] of [
    ['Last name', 'lastName'],
    ['Email', 'emailId'],
    ['Username', 'username'],
    ['First name', 'firstName'],
  ] as const) {
    const ascending = await rowsReadWith(page, `${property},asc`, () => sortBy(page, option));
    await expectRowsOf(page, ascending);
    await expect(
      page.getByRole('button', { name: `Sorted by ${option.toLowerCase()}` }),
    ).toBeVisible();
  }

  const descending = await rowsReadWith(page, 'firstName,desc', () => sortBy(page, 'Z to A'));
  await expectRowsOf(page, descending);
  expect(descending.content[0]?.username).not.toBe(undefined);

  // The two column headers sort too, and the menu and the headers show the same order.
  const userHeader = page.getByRole('columnheader', { name: /User/ });
  const contactHeader = page.getByRole('columnheader', { name: /Contact/ });
  const byEmail = await rowsReadWith(page, 'emailId,asc', () =>
    contactHeader.getByRole('button').click(),
  );
  await expectRowsOf(page, byEmail);
  await expect(contactHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.getByRole('button', { name: 'Sorted by email' })).toBeVisible();

  const byUsername = await rowsReadWith(page, 'username,asc', () => sortBy(page, 'Username'));
  await expectRowsOf(page, byUsername);
  await expect(userHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect(contactHeader).not.toHaveAttribute('aria-sort', 'ascending');
});

test('a user created elsewhere appears within 30 seconds, without a reload', async ({ page }) => {
  // A first name nobody has yet: the search for it finds the new user alone.
  const firstName = `Zq${randomLetters(8)}`;
  await page.goto(USERS);
  await search(page, firstName);
  await expect(noUsersMatch(page)).toBeVisible();
  await page.evaluate(() => window.sessionStorage.setItem('e2e.same-page', 'yes'));

  const created = await seedParticipant({ namePrefix: 'e2e_fresh', firstName, lastName: 'Fresh' });

  await expect(usernamesShown(page)).toHaveText([`@${created.username}`], { timeout: 32_000 });
  // The page was never loaded again: what it kept for itself is still there.
  expect(await page.evaluate(() => window.sessionStorage.getItem('e2e.same-page'))).toBe('yes');
  await expect(page.getByRole('table').getByText(`${firstName} Fresh`)).toBeVisible();
});

test('a link to a user who is not on the page opens their details', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const [participant] = await seed.participants();
  const auctioneer = await seed.auctioneer();
  const found = await listUsers(seededAdministrator.api, { phrases: [participant.username] });
  const id = found.content[0]?.id ?? '';

  // The search shows the auctioneer alone, so the participant is read by id.
  await page.goto(`${USERS}?phrases=${auctioneer.username}&view=${id}`);
  await expect(usernamesShown(page)).toHaveText([`@${auctioneer.username}`]);

  const details = page.getByRole('dialog');
  await expect(details.getByText(`@${participant.username}`)).toBeVisible();
  await expect(details.getByText(participant.emailId)).toBeVisible();
});

test('a user’s picture is read from the address the backend gives', async ({ page, seed }) => {
  const [participant] = await seed.participants();
  await participant.session.api.PATCH('/api/v1/users/me', {
    body: { profilePicture: ONE_DOT_PNG },
  });

  await page.goto(`${USERS}?phrases=${participant.username}`);
  await expect(usernamesShown(page)).toHaveText([`@${participant.username}`]);

  const picture = page.getByRole('table').locator('img[data-slot="picture"]');
  await expect(picture).toHaveAttribute(
    'src',
    /^http:\/\/localhost:8090\/api\/v1\/users\/.+\/profile-picture/,
  );
  // It is a picture the browser could read, not a broken one.
  await expect
    .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test('the export holds the users the filters match', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const [participant] = await seed.participants();
  await page.goto(`${USERS}?phrases=${participant.username}`);
  await expect(usernamesShown(page)).toHaveText([`@${participant.username}`]);

  const oneUser = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const lines = (await readFile(await (await oneUser).path(), 'utf8')).trim().split(/\r?\n/);

  expect(lines).toHaveLength(2);
  expect(lines[0]).toContain('Username');
  expect(lines[1]).toContain(participant.username);
  expect(lines[1]).toContain(participant.emailId);

  // Without a filter it is everybody, read a hundred at a time, and nobody comes twice.
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(usernamesShown(page)).toHaveCount(16);
  const everyone = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const rows = (await readFile(await (await everyone).path(), 'utf8')).trim().split(/\r?\n/);
  const usernames = rows.slice(1).map((row) => row.split(',')[0]);

  const inAll = await listUsers(seededAdministrator.api, { size: 1 });
  const everybody = inAll.page.totalRecords;
  expect(new Set(usernames).size).toBe(usernames.length);
  // One file holds at most EXPORT_LIMIT users. Other tests create users meanwhile, so the two
  // counts may differ by those few.
  expect(Math.abs(usernames.length - Math.min(everybody, EXPORT_LIMIT))).toBeLessThan(10);
  // A database that many test runs filled holds more: the person is told the file was cut off.
  if (everybody > EXPORT_LIMIT + 10) {
    expect(usernames).toHaveLength(EXPORT_LIMIT);
    await expect(page.getByText(/^Exported the first 5,000 of [\d,]+ users\./)).toBeVisible();
  }
});

test('the rows’ places show while the first answer is on its way', async ({ page }) => {
  // The real answer, held back for a moment.
  await page.route(
    (url) => url.pathname === '/api/v1/users',
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.continue();
    },
  );

  await page.goto(USERS);

  await expect(page.getByLabel('Loading users').filter({ visible: true })).toBeVisible();
  await expect(usernamesShown(page)).toHaveCount(16);
  await expect(page.getByLabel('Loading users')).toHaveCount(0);
});

test('without a connection the list says so, and reads again when asked', async ({ page }) => {
  // No backend answers like this, so the connection is cut in the browser.
  const isList = (url: URL) => url.pathname === '/api/v1/users';
  await page.route(isList, (route) => route.abort());

  await page.goto(USERS);

  const problem = page.getByRole('alert').filter({ hasText: 'The server could not be reached' });
  await expect(problem).toBeVisible();
  await expect(usernamesShown(page)).toHaveCount(0);

  await page.unroute(isList);
  await problem.getByRole('button', { name: 'Try again' }).click();

  await expect(usernamesShown(page)).toHaveCount(16);
  await expect(problem).toHaveCount(0);

  // A later read that fails keeps the rows that were read, and says that they are old.
  await page.route(isList, (route) => route.abort());
  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByText('The list could not be read again.')).toBeVisible();
  await expect(usernamesShown(page)).toHaveCount(16);

  await page.unroute(isList);
  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByText('The list could not be read again.')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the users are cards, and the order and the filters are buttons', async ({ page }) => {
    await page.goto(USERS);

    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(16);
    await expect(page.getByRole('table')).toBeHidden();
    await expect(page.getByText(/^1–16 of \d+$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();

    const sorted = await rowsReadWith(page, 'lastName,asc', () => sortBy(page, 'Last name'));

    await expect(cards.first()).toContainText(`@${sorted.content[0]?.username}`);
    await expect(page.getByRole('button', { name: 'Sorted by last name' })).toBeVisible();

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText(/^17–32 of \d+$/)).toBeVisible();
  });
});
