/**
 * The participants of an auction on the real backend: the list with its pages, its filters and
 * its order (all the backend's), the queue of what waits for review, a viewer who may not read
 * the auction's steps, a list that follows what happens elsewhere, and the list on a phone.
 */
import type { Locator, Page, Request } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { auctionWithPeople, joinAuction } from './30-people';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';

const SEARCH = 'Search name, username, email or mobile';

function peopleOf(auctionId: string, query = ''): string {
  return `${ROUTES.admin}/auctions/${auctionId}/view?tab=people${query}`;
}

function isListOf(auctionId: string) {
  return (url: URL) => url.pathname === `/api/v1/auctions/${auctionId}/participants`;
}

/** A read of a page of rows, not of a tab's count (which asks for one participant). */
function isRowsReadOf(auctionId: string) {
  return (request: Request) => {
    const url = new URL(request.url());
    return isListOf(auctionId)(url) && url.searchParams.get('size') !== '1';
  };
}

type Asked = URLSearchParams;

/** The page's read of rows that `isMeant`, sent after `act`: other reads go on meanwhile. */
async function rowsAskedBy(
  page: Page,
  auctionId: string,
  isMeant: (asked: Asked) => boolean,
  act: () => Promise<void>,
): Promise<Asked> {
  const asked = page.waitForRequest(
    (request) => isRowsReadOf(auctionId)(request) && isMeant(new URL(request.url()).searchParams),
  );
  await act();
  return new URL((await asked).url()).searchParams;
}

function names(param: string) {
  return (asked: Asked) => asked.has(param);
}

function sortsBy(first: string) {
  return (asked: Asked) => asked.get('sort') === first;
}

/** The participants on the screen: rows on a desk, cards on a phone. */
function peopleShown(page: Page): Locator {
  return page.locator('[data-slot="participant-identity"]').filter({ visible: true });
}

function rowOf(page: Page, username: string): Locator {
  return page.getByRole('row').filter({ hasText: `@${username}` });
}

function queueTab(page: Page, name: string): Locator {
  return page.getByRole('tablist', { name: 'Participants to show' }).getByRole('tab', { name });
}

/** The tab's count, whole: "1" must not be met by 17. */
async function expectQueueCount(page: Page, name: string, count: number) {
  await expect(queueTab(page, name)).toHaveText(new RegExp(`^${name}\\s*${count}$`));
}

async function search(page: Page, phrase: string) {
  await page.getByLabel(SEARCH).fill(phrase);
  await page.getByLabel(SEARCH).press('Enter');
}

/** Ticks or unticks a value of one of the two facets of the bar. */
async function toggleFacet(page: Page, facet: 'Invitation' | 'Step state', value: string) {
  // The facet's button holds its name and, once a value is chosen, how many are.
  await page.getByRole('button', { name: new RegExp(`^${facet}( \\d+)?$`) }).click();
  await page.getByRole('option', { name: value }).click();
  await page.keyboard.press('Escape');
}

test('the list shows who takes part, how far each is, and turns to the next page', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  await browseAs(people.auctioneer.session);

  await page.goto(peopleOf(people.auction.id));

  await expect(peopleShown(page)).toHaveCount(16);
  await expect(page.getByText('Showing 1–16 of 17 participants')).toBeVisible();
  await expectQueueCount(page, 'All', 17);
  await expectQueueCount(page, 'Waiting for review', 1);

  // Everyone joined a public auction on their own: no invitation to answer.
  const reported = rowOf(page, people.reported.username);
  await expect(reported).toContainText('Bela Bidder');
  await expect(reported).toContainText(people.reported.emailId);
  await expect(reported).toContainText('shown as');
  await expect(reported.locator('[data-slot="invitation-status"]')).toHaveAttribute(
    'data-status',
    'NA',
  );
  await expect(reported).toContainText('Not applicable');
  // A reported deposit waits for the auctioneer and does not count yet.
  await expect(reported).toContainText('1 of 2 steps done, 1 waiting for you');
  await expect(reported).toContainText('Not eligible yet');

  const termsOnly = rowOf(page, people.termsOnly.username);
  await expect(termsOnly.locator('[data-slot="steps-progress"]')).toHaveText('1 of 2 steps done');
  await expect(termsOnly).toContainText('Not eligible yet');

  const confirmed = rowOf(page, people.confirmed.username);
  await expect(confirmed).toContainText('2 of 2 steps done');
  await expect(confirmed).toContainText('Eligible to make offers');

  const firstPage = await peopleShown(page).allInnerTexts();
  await page.getByRole('button', { name: 'Next page' }).click();

  await expect(page.getByText('Showing 17–17 of 17 participants')).toBeVisible();
  await expect(peopleShown(page)).toHaveCount(1);
  const [last] = await peopleShown(page).allInnerTexts();
  expect(firstPage).not.toContain(last);
  await expect(page.getByRole('row').last()).toContainText('0 of 2 steps done');

  // Another page size begins at the first page again.
  await page.getByLabel('Rows per page').selectOption('32');
  await expect(page.getByText('Showing 1–17 of 17 participants')).toBeVisible();
  await expect(peopleShown(page)).toHaveCount(17);
});

test('a search, an invitation status and a step state narrow the list on the server, and stay in the address', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  const { id } = people.auction;
  await browseAs(people.auctioneer.session);
  await page.goto(peopleOf(id));
  await expect(peopleShown(page)).toHaveCount(16);

  // The search is the backend's: the phrase goes with the call.
  const searched = await rowsAskedBy(page, id, names('phrases'), () =>
    search(page, people.termsOnly.username),
  );
  expect(searched.getAll('phrases')).toEqual([people.termsOnly.username]);
  await expect(peopleShown(page)).toHaveCount(1);
  await expect(rowOf(page, people.termsOnly.username)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`tab=people&phrases=${people.termsOnly.username}`));

  // The address holds the filter: a reload shows the same list.
  await page.reload();
  await expect(peopleShown(page)).toHaveCount(1);
  await expect(rowOf(page, people.termsOnly.username)).toBeVisible();

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(peopleShown(page)).toHaveCount(16);
  await expect(page).toHaveURL(/view\?tab=people$/);

  // Nobody was invited to this public auction, so nobody accepted an invitation.
  const byInvitation = await rowsAskedBy(page, id, names('invitationStatus'), () =>
    toggleFacet(page, 'Invitation', 'Accepted'),
  );
  expect(byInvitation.getAll('invitationStatus')).toEqual(['ACCEPTED']);
  await expect(
    page.getByText('No participants match these filters').filter({ visible: true }),
  ).toBeVisible();

  await toggleFacet(page, 'Invitation', 'Not applicable');
  await expect(peopleShown(page)).toHaveCount(16);
  await page.getByRole('button', { name: 'Remove filter Invitation: Accepted' }).click();
  await page.getByRole('button', { name: 'Remove filter Invitation: Not applicable' }).click();

  // Three people completed a step: all three the terms, one of them the deposit too.
  const byState = await rowsAskedBy(page, id, names('stepState'), () =>
    toggleFacet(page, 'Step state', 'Completed'),
  );
  expect(byState.getAll('stepState')).toEqual(['COMPLETED']);
  expect(byState.get('stepId')).toBeNull();
  await expect(peopleShown(page)).toHaveCount(3);

  const ofOneStep = await rowsAskedBy(page, id, names('stepId'), async () => {
    await page.getByRole('combobox', { name: 'The step the states are of' }).click();
    await page.getByRole('option', { name: 'On “Earnest money deposit”' }).click();
  });
  expect(ofOneStep.get('stepId')).toBe(people.depositStepId);
  await expect(peopleShown(page)).toHaveCount(1);
  await expect(rowOf(page, people.confirmed.username)).toBeVisible();
  await expect(page.getByText('Step: Earnest money deposit')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`stepState=COMPLETED&stepId=${people.depositStepId}`));
});

test('the queue holds who waits for review, and says so when nobody does', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  await browseAs(people.auctioneer.session);
  await page.goto(peopleOf(people.auction.id));
  await expect(peopleShown(page)).toHaveCount(16);

  const queue = await rowsAskedBy(page, people.auction.id, names('stepState'), () =>
    queueTab(page, 'Waiting for review').click(),
  );

  expect(queue.getAll('stepState')).toEqual(['SUBMITTED']);
  await expect(peopleShown(page)).toHaveCount(1);
  await expect(rowOf(page, people.reported.username)).toContainText('1 waiting for you');
  await expect(page).toHaveURL(/tab=people&stepState=SUBMITTED$/);
  await expect(queueTab(page, 'Waiting for review')).toHaveAttribute('aria-selected', 'true');

  // The queue has an address of its own: what an email or the auctions list may link to.
  await page.goto(peopleOf(people.auction.id, '&stepState=SUBMITTED'));
  await expect(queueTab(page, 'Waiting for review')).toHaveAttribute('aria-selected', 'true');
  await expect(peopleShown(page)).toHaveCount(1);

  await queueTab(page, 'All').click();
  await expect(peopleShown(page)).toHaveCount(16);

  // In the seeded live auction both participants did their one step: nothing waits.
  const { LIVE: live } = await seed.auctionsToRead();
  await page.goto(peopleOf(live.id, '&stepState=SUBMITTED'));

  await expect(
    page.getByText('Nothing is waiting for review').filter({ visible: true }),
  ).toBeVisible();
  await expectQueueCount(page, 'Waiting for review', 0);

  await page
    .getByRole('button', { name: 'Show all participants' })
    .filter({ visible: true })
    .click();
  await expect(peopleShown(page)).toHaveCount(2);
  await expect(page.getByRole('row').filter({ hasText: 'Eligible to make offers' })).toHaveCount(2);
});

test('the order is the backend’s, by the header and by the menu', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  const { id } = people.auction;
  await browseAs(people.auctioneer.session);
  await page.goto(peopleOf(id));
  await expect(peopleShown(page).first()).toContainText('Aarav Member');

  const header = page.getByRole('columnheader', { name: /Participant/ });
  await expect(header).toHaveAttribute('aria-sort', 'ascending');

  // Two people may share a name: every order ends in the login name, which nobody shares.
  const descending = await rowsAskedBy(page, id, sortsBy('name,desc'), () =>
    header.getByRole('button').click(),
  );
  expect(descending.getAll('sort')).toEqual(['name,desc', 'loginName,asc']);
  await expect(peopleShown(page).first()).toContainText('Sneha Member');
  await expect(header).toHaveAttribute('aria-sort', 'descending');

  const byLogin = await rowsAskedBy(page, id, sortsBy('loginName,desc'), async () => {
    await page.getByRole('button', { name: 'Sorted by name' }).click();
    await page.getByRole('menuitemradio', { name: 'Username or email' }).click();
  });
  expect(byLogin.getAll('sort')).toEqual(['loginName,desc']);
  await expect(page.getByRole('button', { name: 'Sorted by username or email' })).toBeVisible();
  await expect(header).not.toHaveAttribute('aria-sort', 'descending');
  // The seed's two usernames begin with `e2e_bidder`, the crowd's with `e2e_crowd`.
  await expect(peopleShown(page).first()).toContainText('@e2e_crowd');
});

test('someone who joins shows within 30 seconds without a reload; an auction that has ended is read once', async ({
  page,
  context,
  browseAs,
  seed,
}) => {
  test.setTimeout(180_000);
  const [auctioneer, [joiner], published, { CANCELLED: cancelled }] = await Promise.all([
    seed.auctioneer(),
    seed.participants(),
    seed.auction('PUBLISHED'),
    seed.auctionsToRead(),
  ]);
  await browseAs(auctioneer.session);

  // A cancelled auction changes no more: its participants are read once.
  const ended = await context.newPage();
  let readsOfTheEnded = 0;
  ended.on('request', (request) => {
    if (isRowsReadOf(cancelled.id)(request)) readsOfTheEnded += 1;
  });
  await ended.goto(peopleOf(cancelled.id));
  await expect(ended.getByText('No participants yet').filter({ visible: true })).toBeVisible();
  const endedReadAt = Date.now();

  await page.bringToFront();
  await page.goto(peopleOf(published.id));
  await expect(page.getByText('No participants yet').filter({ visible: true })).toBeVisible();
  await expectQueueCount(page, 'All', 0);
  // A page that loads again counts here: the row must come by the list's own read.
  let pagesLoaded = 0;
  page.on('load', () => (pagesLoaded += 1));

  await joinAuction(joiner.session, published.id);

  await expect(rowOf(page, joiner.username)).toBeVisible({ timeout: 40_000 });
  await expectQueueCount(page, 'All', 1);
  await expect(rowOf(page, joiner.username)).toContainText('0 of 1 step done');
  expect(pagesLoaded).toBe(0);

  // A list that is read again is read every thirty seconds: the other page is given longer.
  await ended.bringToFront();
  await ended.waitForTimeout(Math.max(0, 32_000 - (Date.now() - endedReadAt)));
  expect(readsOfTheEnded).toBe(1);
});

test('who may not read the auction’s steps sees the people and no verdict on their offers', async ({
  page,
  browseAs,
  seed,
  seededAdministrator,
}) => {
  test.setTimeout(180_000);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_people_reader',
    label: 'Participants reader of a test',
    permissions: [P.auctions.read, P.participants.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_peoplereader',
    firstName: 'Pia',
    lastName: 'Reader',
    role,
  });
  const people = await auctionWithPeople(seed);
  await browseAs(reader.session);
  // The list asks the backend for nothing this viewer may not have.
  const refusedToThePage: string[] = [];
  const askedFor: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refusedToThePage.push(`${answer.status()} ${answer.url()}`);
  });
  page.on('request', (request) => askedFor.push(new URL(request.url()).pathname));

  await page.goto(peopleOf(people.auction.id));

  await expect(peopleShown(page)).toHaveCount(16);
  await expect(rowOf(page, people.confirmed.username)).toContainText('2 of 2 steps done');
  // Which steps are mandatory is the auction's setup, which this viewer may not read.
  await expect(page.locator('[data-slot="offer-eligibility"]')).toHaveCount(0);

  await toggleFacet(page, 'Step state', 'Completed');
  await expect(peopleShown(page)).toHaveCount(3);
  await expect(page.getByRole('combobox', { name: 'The step the states are of' })).toHaveCount(0);

  expect(askedFor).not.toContain(`/api/v1/auctions/${people.auction.id}/workflow`);
  expect(refusedToThePage).toEqual([]);
});

test('the rows’ places show while the first answer is on its way', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  await browseAs(people.auctioneer.session);
  // The real answer, held back for a moment.
  await page.route(isListOf(people.auction.id), async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });

  await page.goto(peopleOf(people.auction.id));

  await expect(page.getByLabel('Loading participants').filter({ visible: true })).toBeVisible();
  await expect(peopleShown(page)).toHaveCount(16);
  await expect(page.getByLabel('Loading participants')).toHaveCount(0);
});

test('without a connection the list says so, and reads again when asked', async ({
  page,
  browseAs,
  seed,
}) => {
  const people = await auctionWithPeople(seed);
  await browseAs(people.auctioneer.session);
  // No backend answers like this, so the connection is cut in the browser.
  const isList = isListOf(people.auction.id);
  await page.route(isList, (route) => route.abort());

  await page.goto(peopleOf(people.auction.id));

  const problem = page.getByRole('alert').filter({ hasText: 'The server could not be reached' });
  await expect(problem).toBeVisible();
  await expect(peopleShown(page)).toHaveCount(0);
  // The auction itself was read: only its participants are missing.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(people.auction.title);

  await page.unroute(isList);
  await problem.getByRole('button', { name: 'Try again' }).click();

  await expect(peopleShown(page)).toHaveCount(16);
  await expect(problem).toHaveCount(0);

  // A later read that fails keeps the rows that were read, and says that they are old.
  await page.route(isList, (route) => route.abort());
  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByText('The list could not be read again.')).toBeVisible();
  await expect(peopleShown(page)).toHaveCount(16);

  await page.unroute(isList);
  await page.getByRole('button', { name: 'Refresh' }).click();

  await expect(page.getByText('The list could not be read again.')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the participants are cards, and the order and the filters are buttons', async ({
    page,
    browseAs,
    seed,
  }) => {
    const people = await auctionWithPeople(seed);
    await browseAs(people.auctioneer.session);

    await page.goto(peopleOf(people.auction.id));

    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(16);
    await expect(page.getByRole('table')).toBeHidden();
    await expect(page.getByText('1–16 of 17', { exact: true })).toBeVisible();
    await expect(cards.first()).toContainText('Aarav Member');
    await expect(cards.first()).toContainText('Eligible to make offers');
    await expect(page.getByRole('button', { name: 'Sorted by name' })).toBeVisible();

    await page.getByRole('button', { name: 'Filters' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await sheet.getByRole('option', { name: 'Submitted' }).click();
    await page.keyboard.press('Escape');

    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText(`@${people.reported.username}`);
    await expect(page.getByRole('button', { name: 'Filters, 1 active' })).toBeVisible();

    const widerBy = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(widerBy).toBe(0);
  });
});
