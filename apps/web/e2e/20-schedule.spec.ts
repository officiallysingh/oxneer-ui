/**
 * The schedule of an auction set and changed on the real backend (brief B3; setup.md, "Screen 3:
 * Schedule and closing"): the first save sets it, by a length or by an end time, with the soft
 * close of an open auction; every later save is a reschedule of what changed. Times are picked
 * on the auction's own clock (Asia/Kolkata) by a viewer whose own clock is Dubai's. From the first
 * save on the soft close is a policy of its own: changed, removed and added through the policy
 * calls (setup.md, "Soft close").
 */
import {
  changeProtocol,
  getAuction,
  nameOf,
  setOfferRules,
  setSchedule,
  type Auction,
  type OfferRulesInput,
} from '@oxneer/api';
import type { Locator, Page } from '@playwright/test';

import {
  SAVE_AND_CONTINUE,
  choice,
  held,
  openSetup,
  platformDescription,
  statusOf,
} from './20-support';
import { expect, test } from './support/fixtures';
import type { ApiSession } from './support/session';

test.use({ timezoneId: 'Asia/Dubai' });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const KOLKATA_AHEAD_OF_UTC = 5.5 * HOUR;
const DUBAI_AHEAD_OF_UTC = 4 * HOUR;

/** An open auction whose first price rule runs 30 minutes: a shorter auction is refused. */
const OPEN_RULES: OfferRulesInput = {
  protocol: { mechanism: 'OPEN', participantVisibility: 'HIDDEN', offerVisibility: 'RANK' },
  priceProgressionPolicy: {
    type: 'PRICE_PROGRESSION_POLICY',
    name: 'Price progression policy',
    policies: [
      {
        type: 'STEP_BASED_OFFER_PRICE_POLICY',
        order: 1,
        windowDuration: 'PT30M',
        steps: [1, 2],
        value: 100,
      },
      {
        type: 'FIXED_PERCENTAGE_BASED_OFFER_PRICE_POLICY',
        order: 2,
        windowDuration: 'PT0S',
        value: 2,
      },
    ],
  },
};
const SEALED_RULES: OfferRulesInput = {
  protocol: { mechanism: 'SEALED', participantVisibility: 'HIDDEN', offerVisibility: 'RANK' },
  sealedOfferPolicy: { type: 'SEALED_OFFER_POLICY', revisions: 1, improvingOnly: true },
};

async function setRules(viewer: ApiSession, auctionId: string, rules: OfferRulesInput) {
  const { etag } = await getAuction(viewer.api, auctionId, []);
  await setOfferRules(viewer.api, auctionId, rules, etag);
}

/**
 * The instant of a day of next month at a time on Kolkata's clock. "Next month" is the one after
 * the month the viewer's calendar opens on: the picker is turned one month on.
 */
function nextMonthAt(day: number, hour: number, minute: number): Date {
  const viewerNow = new Date(Date.now() + DUBAI_AHEAD_OF_UTC);
  const onKolkataClock = Date.UTC(
    viewerNow.getUTCFullYear(),
    viewerNow.getUTCMonth() + 1,
    day,
    hour,
    minute,
  );
  return new Date(onKolkataClock - KOLKATA_AHEAD_OF_UTC);
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Picks a day of next month and a time in the picker a field opens. */
async function pickNextMonth(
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
async function pickTime(picker: Locator, hour: number, minute: number) {
  await picker
    .locator(`[data-val="${twoDigits(hour)}"]`)
    .first()
    .click();
  await picker
    .locator(`[data-val="${twoDigits(minute)}"]`)
    .last()
    .click();
}

const startField = (page: Page) => page.getByLabel('Start', { exact: true });
const softCloseSection = (page: Page) => page.getByRole('region', { name: 'Soft close' });
const instantOf = (time: string | null | undefined) => (time ? new Date(time).toISOString() : null);

/** The soft close the backend holds: "FROM_AUCTION_END_TIME PT2M 5". */
function softCloseOf(auction: Auction): string | null {
  const policy = (auction.policies ?? []).find(
    (one) => nameOf(one.type) === 'SOFT_CLOSE_POLICY',
  ) as { reference?: Record<string, string>; duration?: string; limit?: number } | undefined;
  return policy ? `${nameOf(policy.reference!)} ${policy.duration} ${policy.limit}` : null;
}

/** An open auction scheduled for 20 Dec 2027, 10:00 to 12:00 on Kolkata's clock, with a soft close. */
async function scheduleWithSoftClose(viewer: ApiSession, auctionId: string) {
  await setRules(viewer, auctionId, OPEN_RULES);
  const { etag } = await getAuction(viewer.api, auctionId, []);
  await setSchedule(
    viewer.api,
    auctionId,
    {
      startTime: '2027-12-20T10:00:00+05:30',
      endMode: 'DURATION',
      offerDuration: 'PT2H',
      softClose: { reference: 'FROM_AUCTION_END_TIME', duration: 'PT2M', limit: 5 },
    },
    etag,
  );
}

const softCloseEditor = (page: Page) => page.getByRole('group', { name: 'Soft close' });

async function saveAndGoOnToParticipation(page: Page) {
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByRole('heading', { name: 'Participation', level: 2 })).toBeVisible();
}

test('an open auction is scheduled for a set length with a soft close, each time on the auction’s clock with the viewer’s beside it, and its length is changed afterwards', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await setRules(viewer, draft.id, OPEN_RULES);
  await browseAs(viewer);
  await openSetup(page, draft.id, 3);

  await expect(page.getByText('Times are on the auction’s clock: Asia/Kolkata.')).toBeVisible();
  await expect(choice(page, 'End mode', 'Runs for')).toBeChecked();

  // Without a start nothing is sent.
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(page.getByText('Set when the auction starts.')).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('DRAFT');

  const start = nextMonthAt(15, 10, 30);
  await pickNextMonth(page, startField(page), 15, 10, 30);
  // 10:30 in Kolkata is 9:00 in Dubai.
  await expect(
    page.getByText(/^15 \w+ \d{4}, 10:30 AM IST · Your time: 15 \w+ \d{4}, 9:00 AM GST$/),
  ).toBeVisible();
  await expect(page.getByText(/^Closes 15 \w+ \d{4}, 12:30 PM IST · Your time: /)).toBeVisible();

  // An auction shorter than its price rules is refused by the backend, at the length.
  await page.getByLabel('Hours').fill('0');
  await page.getByLabel('Minutes').fill('20');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(
    page.getByText(/^The auction would run 20 Minutes, but the price rule policies/),
  ).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('DRAFT');

  await page.getByLabel('Hours').fill('3');
  await page.getByLabel('Minutes').fill('0');

  // The soft close: at least a minute, said at its field before anything is sent.
  const softClose = softCloseSection(page);
  await softClose.getByRole('switch', { name: 'Soft close' }).click();
  await expect(softClose.getByText('At least 1 minute.')).toBeVisible();
  await softClose.getByLabel('By').fill('0');
  await page.getByRole('button', { name: SAVE_AND_CONTINUE }).click();
  await expect(softClose.getByText('A soft close must add at least 1 minute')).toBeVisible();
  expect(await statusOf(viewer, draft.id)).toBe('DRAFT');

  await softClose.getByLabel('By').fill('2');
  await softClose.getByLabel('At most').fill('5');
  // What the soft close comes to is said by the platform, from its preview.
  await expect(platformDescription(softClose)).toContainText(
    'Auction extends up to 5 times by 2 Minutes for last moment Bid protection',
  );
  await expect(
    softClose.getByText(/^At the latest the auction closes 15 \w+ \d{4}, 1:40 PM IST/),
  ).toBeVisible();

  await saveAndGoOnToParticipation(page);

  const scheduled = await held(viewer, draft.id);
  expect(nameOf(scheduled.status!.type)).toBe('SCHEDULED');
  expect(nameOf(scheduled.schedule!.endMode)).toBe('DURATION');
  expect(instantOf(scheduled.schedule!.startTime)).toBe(start.toISOString());
  expect(instantOf(scheduled.schedule!.endTime)).toBe(
    new Date(start.getTime() + 3 * HOUR).toISOString(),
  );
  expect(softCloseOf(scheduled)).toBe('FROM_AUCTION_END_TIME PT2M 5');
  expect(instantOf(scheduled.latestPossibleClose)).toBe(
    new Date(start.getTime() + 3 * HOUR + 10 * MINUTE).toISOString(),
  );

  // Read back: the schedule as saved, the soft close as its own line.
  await openSetup(page, draft.id, 3);
  await expect(page.getByLabel('Hours')).toHaveValue('3');
  await expect(
    softCloseSection(page).getByText(
      'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
    ),
  ).toBeVisible();
  await expect(
    softCloseSection(page).getByText(/^At the latest the auction closes 15 \w+ \d{4}, 1:40 PM IST/),
  ).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Soft close' })).toHaveCount(0);

  // A reschedule of the length alone: the start stays, the end moves.
  await page.getByLabel('Hours').fill('4');
  await saveAndGoOnToParticipation(page);

  const rescheduled = await held(viewer, draft.id);
  expect(instantOf(rescheduled.schedule!.startTime)).toBe(start.toISOString());
  expect(instantOf(rescheduled.schedule!.endTime)).toBe(
    new Date(start.getTime() + 4 * HOUR).toISOString(),
  );
  expect(softCloseOf(rescheduled)).toBe('FROM_AUCTION_END_TIME PT2M 5');
});

test('an auction without offer rules is scheduled to end at a set time, without a soft close, and its start is moved afterwards while its end stays', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await browseAs(viewer);
  await openSetup(page, draft.id, 3);

  // A soft close waits for the offer rules.
  await expect(page.getByRole('switch', { name: 'Soft close' })).toBeDisabled();
  await expect(page.getByText('Choose the open mechanism in Offer rules first')).toBeVisible();

  const start = nextMonthAt(15, 10, 30);
  const end = nextMonthAt(15, 16, 45);
  await pickNextMonth(page, startField(page), 15, 10, 30);
  await choice(page, 'End mode', 'Ends at').click();
  // The end the two hours came to is offered.
  await expect(page.getByText(/^Closes 15 \w+ \d{4}, 12:30 PM IST/)).toBeVisible();
  await page.getByLabel('End time').click();
  await pickTime(page.getByRole('dialog'), 16, 45);
  await page.keyboard.press('Escape');
  await expect(page.getByText(/^Closes 15 \w+ \d{4}, 4:45 PM IST/)).toBeVisible();

  await saveAndGoOnToParticipation(page);

  const scheduled = await held(viewer, draft.id);
  expect(nameOf(scheduled.status!.type)).toBe('SCHEDULED');
  expect(nameOf(scheduled.schedule!.endMode)).toBe('TIME_RANGE');
  expect(instantOf(scheduled.schedule!.startTime)).toBe(start.toISOString());
  expect(instantOf(scheduled.schedule!.endTime)).toBe(end.toISOString());
  expect(softCloseOf(scheduled)).toBeNull();

  // Rescheduled: an hour later the same day. The end at a set time stays.
  await openSetup(page, draft.id, 3);
  await expect(choice(page, 'End mode', 'Ends at')).toBeChecked();
  await expect(
    softCloseSection(page).getByText(
      'No soft close: offers in the last moments do not extend the auction.',
    ),
  ).toBeVisible();
  await startField(page).click();
  await pickTime(page.getByRole('dialog'), 11, 30);
  await page.keyboard.press('Escape');
  await saveAndGoOnToParticipation(page);

  const rescheduled = await held(viewer, draft.id);
  expect(instantOf(rescheduled.schedule!.startTime)).toBe(
    new Date(start.getTime() + HOUR).toISOString(),
  );
  expect(instantOf(rescheduled.schedule!.endTime)).toBe(end.toISOString());
  expect(nameOf(rescheduled.schedule!.endMode)).toBe('TIME_RANGE');
});

test('a sealed auction is scheduled without a soft close: the screen offers none', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await setRules(viewer, draft.id, SEALED_RULES);
  await browseAs(viewer);
  await openSetup(page, draft.id, 3);

  await expect(page.getByRole('region', { name: 'When it runs' })).toBeVisible();
  await expect(softCloseSection(page)).toHaveCount(0);

  const start = nextMonthAt(20, 9, 0);
  await pickNextMonth(page, startField(page), 20, 9, 0);
  await saveAndGoOnToParticipation(page);

  const scheduled = await held(viewer, draft.id);
  expect(nameOf(scheduled.status!.type)).toBe('SCHEDULED');
  expect(instantOf(scheduled.schedule!.startTime)).toBe(start.toISOString());
  expect(instantOf(scheduled.schedule!.endTime)).toBe(
    new Date(start.getTime() + 2 * HOUR).toISOString(),
  );
  expect(softCloseOf(scheduled)).toBeNull();
});

test('the soft close of a scheduled open auction is changed on its own, removed, and added again', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await scheduleWithSoftClose(viewer, draft.id);
  await browseAs(viewer);
  await openSetup(page, draft.id, 3);

  const softClose = softCloseSection(page);
  await expect(
    softClose.getByText(
      'Each late offer extends the auction by 2 minutes from the end time, up to 5 times',
    ),
  ).toBeVisible();
  await expect(
    softClose.getByText(/^At the latest the auction closes 20 Dec 2027, 12:10 PM IST/),
  ).toBeVisible();

  // Changed: from the latest offer, 3 minutes, at most 4 times.
  await softClose.getByRole('button', { name: 'Edit the soft close' }).click();
  const editor = softCloseEditor(page);
  await expect(editor.getByLabel('By')).toHaveValue('2');
  await choice(page, 'Extends', 'From the latest offer’s time').click();
  await editor.getByLabel('By').fill('3');
  await editor.getByLabel('At most').fill('4');
  await editor.getByRole('button', { name: 'Save soft close' }).click();
  await expect(
    softClose.getByText(
      'Each late offer extends the auction by 3 minutes from the time of that offer, up to 4 times',
    ),
  ).toBeVisible();
  await expect(editor).toHaveCount(0);
  await expect(
    softClose.getByText(/^At the latest the auction closes 20 Dec 2027, 12:12 PM IST/),
  ).toBeVisible();
  expect(softCloseOf(await held(viewer, draft.id))).toBe('FROM_LATEST_OFFER_TIME PT3M 4');

  // Removed, after a question.
  await softClose.getByRole('button', { name: 'Remove the soft close' }).click();
  const question = page.getByRole('alertdialog', { name: 'Remove the soft close?' });
  await question.getByRole('button', { name: 'Remove soft close' }).click();
  await expect(
    softClose.getByText('No soft close: offers in the last moments do not extend the auction.'),
  ).toBeVisible();
  expect(softCloseOf(await held(viewer, draft.id))).toBeNull();

  // Added again: under a minute is said at the field, then one minute without a limit is taken.
  await softClose.getByRole('button', { name: 'Add a soft close' }).click();
  await editor.getByLabel('By').fill('0');
  await editor.getByRole('button', { name: 'Add soft close' }).click();
  await expect(editor.getByText('A soft close must add at least 1 minute')).toBeVisible();
  expect(softCloseOf(await held(viewer, draft.id))).toBeNull();
  await editor.getByLabel('By').fill('1');
  await editor.getByRole('button', { name: 'Add soft close' }).click();
  // The editor says the same line while it is open: saved is when it has closed.
  await expect(editor).toHaveCount(0);
  await expect(
    softClose.getByText(
      'Each late offer extends the auction by 1 minute from the end time, with no limit',
    ),
  ).toBeVisible();
  // The backend reads "no limit" back as 0 (BF-20-18).
  expect(softCloseOf(await held(viewer, draft.id))).toBe('FROM_AUCTION_END_TIME PT1M 0');

  // The schedule itself was not touched by any of it.
  const still = await held(viewer, draft.id);
  expect(instantOf(still.schedule!.startTime)).toBe('2027-12-20T04:30:00.000Z');
  expect(instantOf(still.schedule!.endTime)).toBe('2027-12-20T06:30:00.000Z');
});

test('a soft close left behind on an auction made sealed is said not to apply and is deleted', async ({
  page,
  browseAs,
  seed,
}) => {
  const viewer = (await seed.auctioneer()).session;
  const draft = await seed.auction('DRAFT');
  await scheduleWithSoftClose(viewer, draft.id);
  const { etag } = await getAuction(viewer.api, draft.id, []);
  await changeProtocol(viewer.api, draft.id, SEALED_RULES.protocol, etag);
  // The backend deletes nothing when the mechanism changes.
  expect(softCloseOf(await held(viewer, draft.id))).toBe('FROM_AUCTION_END_TIME PT2M 5');
  await browseAs(viewer);
  await openSetup(page, draft.id, 3);

  const softClose = softCloseSection(page);
  await expect(softClose.getByText('Does not apply to a sealed auction: delete it.')).toBeVisible();
  await expect(softClose.getByRole('button', { name: 'Edit the soft close' })).toHaveCount(0);

  await softClose.getByRole('button', { name: 'Delete the soft close' }).click();
  const question = page.getByRole('alertdialog', { name: 'Delete the soft close?' });
  await expect(question.getByText(/It does not apply to a sealed auction\.$/)).toBeVisible();
  await question.getByRole('button', { name: 'Delete soft close' }).click();

  await expect.poll(async () => softCloseOf(await held(viewer, draft.id))).toBeNull();
  // A sealed auction without one is shown no soft close at all.
  await expect(question).toBeHidden();
  await expect(softClose).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'When it runs' })).toBeVisible();
});
