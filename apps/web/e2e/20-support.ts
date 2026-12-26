/** What the specs of track 20 share: the list with one auction in it, and auctions the seed has no recipe for. */
import { randomBytes } from 'node:crypto';

import {
  createUser,
  getAuction,
  getSetupSummary,
  nameOf,
  type Auction,
  type AuctionStatusName,
} from '@oxneer/api';
import { uniqueName } from '@oxneer/api/testing';
import { expect, type Locator, type Page } from '@playwright/test';

import { ROUTES } from '@/lib/routes';

import type { Seed, SeededAuction } from './support/seed';
import { AUCTIONS_ADMIN_ROLE } from './support/seed/users';
import type { ApiSession } from './support/session';

export const AUCTIONS = `${ROUTES.admin}/auctions`;

/** The tab of the list an auction of each status is under. */
type Tab = 'draft' | 'upcoming' | 'live' | 'closed' | 'awarded' | 'ended';

/** Opens the list with only this auction in it: its title is searched for. */
export async function findInList(page: Page, title: string, tab: Tab): Promise<Locator> {
  await page.goto(`${AUCTIONS}?${new URLSearchParams({ phrases: title, status: tab })}`);
  const row = page.getByRole('row').filter({ hasText: title });
  await row.waitFor();
  return row;
}

/** Opens the "⋮" menu of the auction's row. */
export async function openMenuOf(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: `More actions for ${title}` }).click();
  await page.getByRole('menu').waitFor();
}

export async function statusOf(viewer: ApiSession, auctionId: string): Promise<AuctionStatusName> {
  const { data } = await getAuction(viewer.api, auctionId, []);
  return nameOf(data.status.type);
}

const fromNow = (milliseconds: number) =>
  new Date(Date.now() + milliseconds).toISOString().replace('Z', '+00:00');

/**
 * The platform's own words for the rule or step being edited there (`ui/LiveDescription.tsx`),
 * read from its preview on the real backend.
 */
export const platformDescription = (place: Page | Locator): Locator =>
  place.getByRole('status', { name: 'The platform’s description' });

/**
 * A scheduled auction whose one mandatory step is due ten minutes before the start. Nobody who
 * enters after the start could do it, so publishing it has no question to ask
 * (`entryCloseRequired: false`). The seed's own auctions have a step without a deadline, and ask.
 */
export async function scheduledAuctionThatAsksNothing(seed: Seed): Promise<SeededAuction> {
  const auctioneer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const path = { id: draft.id };
  const version = async () => (await getAuction(auctioneer.api, draft.id, [])).etag;

  await auctioneer.api.POST('/api/v1/auctions/{id}/offer-rules', {
    params: { path, header: { 'If-Match': await version() } },
    body: {
      protocol: { mechanism: 'OPEN', participantVisibility: 'ALIAS', offerVisibility: 'FULL' },
      priceProgressionPolicy: {
        type: 'PRICE_PROGRESSION_POLICY',
        name: 'Price progression policy',
        policies: [
          {
            type: 'STEP_BASED_OFFER_PRICE_POLICY',
            name: 'Steps',
            order: 1,
            windowDuration: 'PT0S',
            steps: [1, 2, 5],
            value: 100,
          },
        ],
      },
    },
  });
  await auctioneer.api.POST('/api/v1/auctions/{id}/pre-auction-rules', {
    params: { path },
    body: {
      steps: [
        {
          type: 'TNC_FORM_STEP',
          name: 'Terms and Conditions',
          mandatory: true,
          tncText: 'Offer only what you will pay.',
          deadline: 'PT10M',
        },
      ],
      reminderLeads: ['PT1S'],
    },
  });
  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path, header: { 'If-Match': await version() } },
    body: { startTime: fromNow(60 * 60_000), endMode: 'DURATION', offerDuration: 'PT1H' },
  });
  return { ...draft, status: 'SCHEDULED' };
}

/**
 * A scheduled auction with no offer rules: a schedule is all that makes a draft "Scheduled", so
 * its setup is not complete and it cannot be published.
 */
export async function scheduledAuctionWithoutOfferRules(seed: Seed): Promise<SeededAuction> {
  const auctioneer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  const { etag } = await getAuction(auctioneer.api, draft.id, []);

  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: draft.id }, header: { 'If-Match': etag } },
    body: { startTime: fromNow(60 * 60_000), endMode: 'DURATION', offerDuration: 'PT1H' },
  });
  return { ...draft, status: 'SCHEDULED' };
}

/** The listing an auction of the seed sells: the one item of its unit. */
export async function listingOf(
  viewer: ApiSession,
  auction: SeededAuction,
): Promise<{ id: string; name: string }> {
  const { data } = await getAuction(viewer.api, auction.id, ['unit']);
  const item = (data.unit as { item?: { id?: string; name?: string } } | null | undefined)?.item;
  if (!item?.id || !item.name) throw new Error(`The auction ${auction.id} names no listing.`);
  return { id: item.id, name: item.name };
}

/** The scheduler's group of the triggers that start auctions; a trigger is named by its auction's id. */
const START_TRIGGERS = 'auction-start';
/** The platform leaves out of "needs attention" what is late by less than two minutes. */
const LISTED_AS_OVERDUE_AFTER_MS = 2 * 60_000;
const STARTS_IN_MS = 20_000;

export interface OverdueStarts {
  auctions: SeededAuction[];
  /** Lets the scheduler have again the triggers that are still paused, so that no test leaves one behind. */
  release(): Promise<void>;
}

/**
 * Published auctions whose start did not run: the administrator pauses the trigger that would
 * start each (the scheduler's own API), and the start time passes. Stopping the backend over a
 * start does not do it: the scheduler catches up when it is back. Takes two and a half minutes,
 * the time after which the platform lists a start as overdue.
 */
export async function auctionsWithOverdueStart(
  seed: Seed,
  administrator: ApiSession,
  count: number,
): Promise<OverdueStarts> {
  const auctions: SeededAuction[] = [];
  for (let made = 0; made < count; made += 1) {
    auctions.push(
      await seed.auction('PUBLISHED', { startsFarAheadMs: STARTS_IN_MS, staysLiveFor: 'PT1H' }),
    );
  }
  const lastStartsAt = Date.now() + STARTS_IN_MS;
  const triggerOf = (auction: SeededAuction) => ({
    params: { path: { group: START_TRIGGERS, name: auction.id } },
  });
  for (const auction of auctions) {
    await administrator.api.POST(
      '/api/v1/scheduler/triggers/{group}/{name}/pause',
      triggerOf(auction),
    );
  }

  const listedAt = lastStartsAt + LISTED_AS_OVERDUE_AFTER_MS + 5_000;
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, listedAt - Date.now())));

  return {
    auctions,
    async release() {
      for (const auction of auctions) {
        // An auction that was run or cancelled meanwhile has no start trigger any more.
        await administrator.api
          .POST('/api/v1/scheduler/triggers/{group}/{name}/resume', triggerOf(auction))
          .catch(() => undefined);
      }
    },
  };
}

/** Opens the setup wizard of an auction at one of its screens, and waits until its navigator has its marks. */
export async function openSetup(page: Page, auctionId: string, step = 1): Promise<void> {
  await page.goto(`${AUCTIONS}/${auctionId}/edit?step=${step}`);
  await expect(setupRail(page).locator('[data-slot="setup-mark"]').first()).toBeVisible();
}

/** The wizard's navigator. */
export function setupRail(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Auction steps' });
}

/** The entry of one screen in the navigator, with its mark: "Offer rules Not set". */
export function railEntry(page: Page, screen: string): Locator {
  return setupRail(page).getByRole('listitem').filter({ hasText: screen });
}

/** A user who can be named as an auctioneer, with a first name nobody else has to search for. */
export interface Colleague {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
}

/** Letters only: a person's name takes no digit. */
function lettersOnly(length: number): string {
  return Array.from(randomBytes(length), (byte) => String.fromCharCode(97 + (byte % 26))).join('');
}

/**
 * An administrator of auctions as the user administration leaves them: created with the role,
 * never signed in. That is enough to be named: the candidates are the enabled users who hold
 * one of the auctioneer's permissions.
 */
export async function seedColleague(administrator: ApiSession): Promise<Colleague> {
  const { data: roles } = await administrator.api.GET('/api/v1/roles');
  const roleId = roles?.find((role) => role.name === AUCTIONS_ADMIN_ROLE)?.id;
  if (!roleId) throw new Error(`The backend has no role "${AUCTIONS_ADMIN_ROLE}".`);

  const username = uniqueName('e2e_colleague');
  const firstName = `Nm${lettersOnly(8)}`;
  const lastName = 'Colleague';
  const { id } = await createUser(administrator.api, {
    username,
    emailId: `${username}@oxneer.test`,
    firstName,
    lastName,
    roles: [roleId],
  });
  if (!id) throw new Error('The backend answered no id for the new user.');
  return { id, username, firstName, lastName };
}

/** A listing of the catalogue with stock for several units. */
export interface StockedListing {
  id: string;
  name: string;
}

/**
 * A new listing with this much stock, under the first sub-category the backend has. The seed's
 * own listings hold one piece each, which is all one auction needs; a unit of several pieces
 * and two auctions on one listing need more.
 */
export async function seedListingWithStock(
  administrator: ApiSession,
  label: string,
  quantity: number,
): Promise<StockedListing> {
  const { data: subCategories } = await administrator.api.GET('/api/v1/master/sub-categories');
  const subCategory = subCategories?.[0]?.id;
  if (!subCategory) throw new Error('The backend has no sub-category to file a listing under.');

  const name = `${label} ${uniqueName('lot')}`;
  const { data } = await administrator.api.POST('/api/v1/listings', {
    body: { name, description: `${name}, made for a unit`, quantity, subCategory },
  });
  if (!data?.id) throw new Error(`The backend answered no id for the listing "${name}".`);
  return { id: data.id, name };
}

/** How much of a listing no auction holds. */
export async function freeStockOf(viewer: ApiSession, listingId: string): Promise<number> {
  const { data } = await viewer.api.GET('/api/v1/listings/{id}', {
    params: { path: { id: listingId } },
  });
  return data?.quantity?.available ?? 0;
}

// ---------- the Basics screen

export const SAVE_AND_CONTINUE = 'Save & continue';
const SETUP_AFTER_BASICS = /\/admin\/auctions\/([0-9a-f]{24})\/edit\?step=2$/;

export const quantityOf = (page: Page, listingName: string) =>
  page.getByRole('spinbutton', { name: `Quantity of ${listingName}` });

/** Searches a listing by its name and takes it into the unit. */
export async function pickListing(page: Page, listingName: string): Promise<void> {
  await page.getByRole('combobox', { name: 'Search listings' }).fill(listingName);
  await page.getByRole('option', { name: new RegExp(listingName) }).click();
  await expect(quantityOf(page, listingName)).toBeVisible();
}

/** Opens a new auction, waits for its creator to be named and gives it a title. */
export async function startNewAuction(page: Page, title: string): Promise<void> {
  await page.goto(`${AUCTIONS}/new`);
  await expect(
    page.getByRole('list', { name: 'Auctioneers of this auction' }).getByRole('listitem'),
  ).toHaveCount(1);
  await page.getByLabel('Title', { exact: true }).fill(title);
}

/** Saves a new auction's Basics screen and answers the id the backend gave it. */
export async function saveNewAuction(page: Page): Promise<string> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page).toHaveURL(SETUP_AFTER_BASICS, { timeout: 30_000 });
  return SETUP_AFTER_BASICS.exec(page.url())?.[1] ?? '';
}

/** Saves a change of a saved auction's Basics screen: the wizard goes on to the offer rules. */
export async function saveBasicsChange(page: Page): Promise<void> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
}

// ---------- what an auction is listed under

export interface FilingCategory {
  id: string;
  name: string;
  /** Its sub-categories' ids by their names. */
  subCategories: Record<string, string>;
}

/** Two categories of fixed names for the journeys to choose among. */
export const GOODS = {
  name: 'Setup test goods',
  // One more than an auction can be listed under.
  subCategories: Array.from(
    { length: 16 },
    (_, index) => `Setup lot ${String(index + 1).padStart(2, '0')}`,
  ),
};
export const SERVICES = {
  name: 'Setup test services',
  subCategories: ['Setup service A', 'Setup service B'],
};

/**
 * A category of the master data with these sub-categories: found by its name, and made with
 * whatever of it is missing. The names are fixed, so every run after the first finds them and
 * the master data does not grow with the runs.
 */
export async function ensureFilingCategory(
  administrator: ApiSession,
  wanted: { name: string; subCategories: string[] },
): Promise<FilingCategory> {
  const { data: categories = [] } = await administrator.api.GET('/api/v1/master/categories');
  let id = categories.find((category) => category.name === wanted.name)?.id ?? '';
  if (!id) {
    const { data } = await administrator.api.POST('/api/v1/master/categories', {
      body: { name: wanted.name, icon: 'FaBoxOpen' },
    });
    id = data?.id ?? '';
  }
  if (!id) throw new Error(`The backend answered no id for the category "${wanted.name}".`);

  const subCategoriesOf = async () => {
    const { data = [] } = await administrator.api.GET(
      '/api/v1/master/categories/{id}/sub-categories',
      { params: { path: { id } } },
    );
    return data;
  };
  const existing = await subCategoriesOf();
  for (const name of wanted.subCategories) {
    if (existing.some((subCategory) => subCategory.name === name)) continue;
    await administrator.api.POST('/api/v1/master/categories/{id}/sub-categories', {
      params: { path: { id } },
      body: { name, icon: 'FaBox' },
    });
  }
  const subCategories = Object.fromEntries(
    (await subCategoriesOf()).map((subCategory) => [subCategory.name ?? '', subCategory.id ?? '']),
  );
  return { id, name: wanted.name, subCategories };
}

/** What the backend holds an auction to be listed under: its sub-categories' and categories' names. */
export async function filedUnder(
  viewer: ApiSession,
  auctionId: string,
): Promise<{ subCategories: string[]; categories: string[] }> {
  const { data: auction } = await getAuction(viewer.api, auctionId, []);
  return {
    subCategories: (auction.subCategories ?? []).map((subCategory) => subCategory.name ?? ''),
    categories: (auction.categories ?? []).map((category) => category.name ?? ''),
  };
}

// ---------- the Offer rules screen, and an auction published from the list

/** One choice of a group of cards: `choice(page, 'Mechanism', 'Sealed')`. */
export const choice = (page: Page, group: string, name: string): Locator =>
  page
    .getByRole('radiogroup', { name: group })
    .getByRole('radio', { name: new RegExp(`^${name}`) });

/** Saves the Offer rules screen with the footer's button and waits for the next screen. */
export async function saveAndGoOn(page: Page): Promise<void> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Schedule and closing', level: 2 })).toBeVisible();
}

/** The auction as the backend holds it, with its policies. */
export async function held(viewer: ApiSession, auctionId: string): Promise<Auction> {
  return (await getAuction(viewer.api, auctionId)).data;
}

/** What the journeys need of a saved rule or step to find the platform's line of it. */
interface Saved {
  id?: string;
  type?: Parameters<typeof nameOf>[0];
  order?: number;
  policies?: Saved[];
}

const inOrder = (saved: Saved[]): Saved[] =>
  [...saved].sort((one, other) => (one.order ?? 0) - (other.order ?? 0));

/** The platform's line of every saved rule and step of the auction, by its id: the setup summary's points. */
async function summaryLinesOf(
  viewer: ApiSession,
  auctionId: string,
): Promise<ReadonlyMap<string, string>> {
  const summary = await getSetupSummary(viewer.api, auctionId);
  const lines = new Map<string, string>();
  for (const point of Object.values(summary.steps ?? {}).flatMap((step) => step?.points ?? [])) {
    if (point.id && point.text) lines.set(point.id, point.text);
  }
  return lines;
}

function lineIn(lines: ReadonlyMap<string, string>, saved: Saved): string {
  const line = saved.id ? lines.get(saved.id) : undefined;
  if (!line) throw new Error(`The setup summary has no line for the rule or step ${saved.id}`);
  return line;
}

/** The price rules or clock rules the auction holds inside its price progression, in their order. */
const priceRulesIn = (auction: Auction): Saved[] =>
  ((auction.policies ?? []) as Saved[]).flatMap((rule) => inOrder(rule.policies ?? []));

/**
 * The platform's line of each saved rule or step of the given type, in the auction's order: what a
 * saved row of the setup shows, as the setup summary words it. A price rule or a clock rule is
 * found by its own type, inside the price progression.
 */
export async function platformLinesOf(
  viewer: ApiSession,
  auctionId: string,
  type: string,
): Promise<string[]> {
  const auction = await held(viewer, auctionId);
  const lines = await summaryLinesOf(viewer, auctionId);
  return [
    ...((auction.policies ?? []) as Saved[]),
    ...priceRulesIn(auction),
    ...inOrder((auction.workflow ?? []) as Saved[]),
  ]
    .filter((saved) => saved.type && nameOf(saved.type) === type)
    .map((saved) => lineIn(lines, saved));
}

/** The platform's line of each price rule or clock rule of the auction, in the order they run. */
export async function priceRuleLinesOf(viewer: ApiSession, auctionId: string): Promise<string[]> {
  const auction = await held(viewer, auctionId);
  const lines = await summaryLinesOf(viewer, auctionId);
  return priceRulesIn(auction).map((rule) => lineIn(lines, rule));
}

/** The platform's line of the auction's one rule or step of the type. */
export async function platformLineOf(
  viewer: ApiSession,
  auctionId: string,
  type: string,
): Promise<string> {
  const [line, ...others] = await platformLinesOf(viewer, auctionId, type);
  if (!line || others.length > 0) throw new Error(`The auction does not hold one ${type}`);
  return line;
}

/** A start three days ahead and two hours of offers: all an auction with its offer rules needs besides. */
export async function schedule(auctioneer: ApiSession, auctionId: string): Promise<void> {
  const { etag } = await getAuction(auctioneer.api, auctionId, []);
  const startTime = new Date(Date.now() + 3 * 86_400_000).toISOString().replace('Z', '+00:00');
  await auctioneer.api.PUT('/api/v1/auctions/{id}/schedule', {
    params: { path: { id: auctionId }, header: { 'If-Match': etag } },
    body: { startTime, endMode: 'DURATION', offerDuration: 'PT2H' },
  });
}

/** Whether the auction can be published, as its review says it at the top. */
export const reviewHeadline = (page: Page): Locator =>
  page.getByRole('status', { name: 'Whether the auction can be published' });

/** From the list to the review of an auction: the row's "Review and publish". */
export async function openReviewFromList(page: Page, title: string): Promise<void> {
  await findInList(page, title, 'draft');
  await openMenuOf(page, title);
  await page.getByRole('menuitem', { name: 'Review and publish' }).click();
  await expect(page).toHaveURL(/\/edit\?step=6$/);
  await expect(reviewHeadline(page)).toBeVisible();
}

/** The question before publishing, reached as an auctioneer reaches it: list, review, dialog. */
export async function openPublishDialog(page: Page, title: string): Promise<Locator> {
  await openReviewFromList(page, title);
  await page.getByRole('button', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `Publish “${title}”?` })).toBeVisible();
  return dialog;
}

const MANAGED_TYPES = '/api/v1/meta-data/managed-types';

/** A field of a form, as an administrator writes it under Metadata. */
export interface FormField {
  name: string;
  label: string;
  dataType: 'STRING' | 'INTEGER';
}

/** A form a step can ask for, made for one journey. */
export interface SeededFormType {
  id: string;
  name: string;
  /** Changes the form's fields. While a step holds the form, a field added or removed makes a new version. */
  change: (note: string, fields: FormField[]) => Promise<void>;
  /** Deletes the form. A step that took it keeps it; nothing new can choose it. */
  remove: () => Promise<void>;
}

/**
 * A form made by an administrator, as forms are made under Metadata. The backend takes a
 * description only once, a deleted form's included (BF-20-22), so it carries the run's name too.
 */
export async function seedFormType(
  administrator: ApiSession,
  fields: FormField[],
): Promise<SeededFormType> {
  const name = `Bidder profile ${uniqueName('form')}`;
  const made = await administrator.api.POST(MANAGED_TYPES, {
    body: { name, description: `Who is bidding: ${name}`, type: 'FORM', properties: fields },
  });
  const id = made.data?.id ?? '';

  async function versionOf(): Promise<string> {
    const read = await administrator.api.GET(`${MANAGED_TYPES}/{id}`, {
      params: { path: { id } },
    });
    return read.response.headers.get('etag') ?? '';
  }

  return {
    id,
    name,
    change: async (note, properties) => {
      await administrator.api.PUT(`${MANAGED_TYPES}/{id}/properties`, {
        params: { path: { id }, header: { 'If-Match': await versionOf() } },
        body: { note, properties },
      });
    },
    remove: async () => {
      // The OpenAPI document names no `If-Match` for this call; the backend takes one.
      await administrator.api.DELETE(`${MANAGED_TYPES}/{id}`, {
        params: { path: { id } },
        headers: { 'If-Match': await versionOf() },
      });
    },
  };
}

// ---------- an auction set up screen by screen

export const startField = (page: Page) => page.getByLabel('Start', { exact: true });

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Picks a day of next month and a time in the picker a field opens. */
export async function pickNextMonth(
  page: Page,
  field: Locator,
  day: number,
  hour: number,
  minute: number,
) {
  await field.click();
  const picker = page.getByRole('dialog');
  await picker.getByRole('button', { name: 'Go to the Next Month' }).click();
  await picker.getByRole('button', { name: new RegExp(` ${day}(st|nd|rd|th), `) }).click();
  await pickTime(picker, hour, minute);
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
}

/** The hours are the picker's first list, the minutes its last. */
export async function pickTime(picker: Locator, hour: number, minute: number) {
  await picker
    .locator(`[data-val="${twoDigits(hour)}"]`)
    .first()
    .click();
  await picker
    .locator(`[data-val="${twoDigits(minute)}"]`)
    .last()
    .click();
}

/** Fills a length given in hours and minutes, in the group of that name. */
export async function setLength(within: Page | Locator, name: string, hours: number, minutes = 0) {
  const group = within.getByRole('group', { name });
  await group.getByLabel('Hours').fill(String(hours));
  await group.getByLabel('Minutes').fill(String(minutes));
}

/** Saves the open screen with the footer's button and waits for the screen that follows. */
export async function saveAndOpen(page: Page, nextScreen: string | RegExp): Promise<void> {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByRole('heading', { name: nextScreen, level: 2, exact: true }),
  ).toBeVisible();
}

/** A new auction of one listing at an opening price, created by the Basics screen's first save. */
export async function createAuctionOnScreen(
  page: Page,
  auction: { title: string; listingName: string; openingPrice: number },
): Promise<string> {
  await startNewAuction(page, auction.title);
  await pickListing(page, auction.listingName);
  await page.locator('#openingPrice').fill(String(auction.openingPrice));
  const auctionId = await saveNewAuction(page);
  await expect(page.getByRole('heading', { name: 'Offer rules', level: 2 })).toBeVisible();
  return auctionId;
}

/** The instant the auction starts, as the backend holds it. */
/** How long offers are taken, in minutes, as the backend holds the schedule. */
export function offerMinutesOf(auction: Auction): number | null {
  const { startTime, endTime } = auction.schedule ?? {};
  if (!startTime || !endTime) return null;
  return (new Date(endTime).getTime() - new Date(startTime).getTime()) / 60_000;
}

/**
 * Publishes from the review. Where the platform asks until when people can enter, the answer
 * is the radio of that name; where it asks nothing, the dialog must offer no answer.
 */
export async function publishFromReview(
  page: Page,
  title: string,
  entryAnswer?: string,
): Promise<void> {
  await expect(reviewHeadline(page)).toContainText('Ready to publish');
  await page.getByRole('button', { name: 'Publish auction…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `Publish “${title}”?` })).toBeVisible();

  const publish = dialog.getByRole('button', { name: 'Publish auction' });
  if (entryAnswer) {
    await expect(dialog.getByRole('radio')).toHaveCount(3);
    await expect(publish).toBeDisabled();
    await dialog.getByRole('radio', { name: entryAnswer }).check();
  } else {
    await expect(dialog.getByRole('radio')).toHaveCount(0);
  }
  await publish.click();

  await expect(page.getByText(`Published “${title}”`)).toBeVisible();
  // The setup is over: the auction goes on at its own page, where it is run.
  await expect(page).toHaveURL(AUCTION_PAGE_AFTER_PUBLISHING);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

/**
 * Where publishing leads: the auction's own page, and for an auction by invitation its
 * participants with "Invite people" open.
 */
export const AUCTION_PAGE_AFTER_PUBLISHING =
  /\/admin\/auctions\/[^/?]+\/view(\?tab=people&invite=1)?$/;
