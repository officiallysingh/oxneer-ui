/**
 * The payment step of the auction page, to read (L.5, M.2): what a payment is made of, head by
 * head with what happens to the money, and what the backend says is due. Paying itself is not
 * here yet. Each journey runs on the real backend, with an auction and people of its own.
 */
import type { Locator, Page } from '@playwright/test';

import { formatMoney } from '@/lib/format/money';

import {
  acceptTerms,
  auctionPagePath,
  awardedAuctionWithCreditedDeposit,
  CREDITED_DEPOSIT,
  CREDITED_STEP_NAMES,
  join,
  PAYMENT_STEP_NAMES,
  publishedAuctionWithPayments,
  recordDepositFor,
  stepDialog,
  stepRow,
} from './40-support';
import { expect, test } from './support/fixtures';
import { seedParticipant } from './support/seed/users';
import type { ApiSession } from './support/session';

const { online: ENTRY, offline: OFFICE, winner: WINNING } = PAYMENT_STEP_NAMES;

const RETURNED_OR_CREDITED =
  "Returned if you don't win or the auction doesn't go ahead. Counted towards the price if you win. Kept (forfeited) if you win but don't complete the purchase.";
const NOT_HERE_ONLINE = 'Paying on this page is not available yet.';
const NOT_HERE_OFFLINE = 'Reporting a payment on this page is not available yet.';
const PAID_OUTSIDE =
  'It is paid outside the platform (cash, cheque or bank transfer) and reported to the auctioneer, who confirms it.';

const newBidder = () =>
  seedParticipant({ namePrefix: 'e2e_bidder', firstName: 'Paula', lastName: 'Payer' });

const part = (page: Page, slot: string): Locator =>
  stepDialog(page).locator(`[data-slot="${slot}"]`);

/** The head of that name in the open step, by its own name only. */
const head = (page: Page, name: string): Locator =>
  part(page, 'payment-head').filter({
    has: page.locator(`[data-slot="payment-head-name"]:text-is("${name}")`),
  });

/** The amounts of the heads, in the order the step shows them. */
const amounts = (page: Page) => part(page, 'payment-head-amount').allTextContents();

async function openStep(page: Page, name: string): Promise<void> {
  await stepRow(page, name).getByRole('button').first().click();
  await expect(part(page, 'payment-step')).toBeVisible();
}

async function closeStep(page: Page): Promise<void> {
  await stepDialog(page).getByRole('button', { name: 'Back to the auction' }).click();
  await expect(stepDialog(page)).toHaveCount(0);
}

async function stepIdOf(viewer: ApiSession, auctionId: string, name: string): Promise<string> {
  const { data } = await viewer.api.GET('/api/v1/auctions/{id}/visible', {
    params: { path: { id: auctionId } },
  });
  const id = data?.workflow?.find((step) => step.name === name)?.id;
  if (!id) throw new Error(`The auction ${auctionId} shows no step “${name}”.`);
  return id;
}

test('a visitor reads what each payment is made of and how it is paid: no sum, and the backend is not asked for one', async ({
  page,
  seed,
}) => {
  const auction = await publishedAuctionWithPayments(seed);
  const dueCalls: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/payment')) dueCalls.push(request.url());
  });

  await page.goto(auctionPagePath(auction.id));
  await openStep(page, ENTRY);

  // The tax stands after the fee it is taken of; a share of the price is said as a share.
  await expect(part(page, 'payment-head').locator('p:first-child')).toHaveText([
    'EMD Deposit',
    'Bid security Deposit',
    'Participation fee Fee',
    'GST Tax',
  ]);
  expect(await amounts(page)).toEqual([
    '₹500.00',
    '2% of the opening price',
    '₹100.00',
    '18% of Participation fee',
  ]);
  await expect(head(page, 'EMD')).toContainText('A security for your bids');
  // The words the backend writes for someone who pays, with this app's apostrophe.
  await expect(head(page, 'EMD').locator('[data-slot="payment-head-terms"]')).toHaveText(
    RETURNED_OR_CREDITED.replaceAll("'", '’'),
  );
  await expect(head(page, 'Participation fee')).toContainText('A fee: never returned.');
  await expect(head(page, 'GST')).toContainText('Returned or kept with Participation fee.');
  await expect(part(page, 'payment-mode')).toHaveText('It is paid online, on this platform.');
  await expect(part(page, 'payment-sum')).toHaveCount(0);
  await expect(part(page, 'payment-not-here')).toHaveCount(0);
  await closeStep(page);

  await openStep(page, WINNING);
  expect(await amounts(page)).toEqual(['100% of the winning price']);
  await expect(head(page, 'Price')).toContainText(
    'Returned if you win but don’t complete the purchase.',
  );
  await expect(part(page, 'payment-mode')).toHaveText(PAID_OUTSIDE);
  expect(dueCalls).toEqual([]);
});

test('a participant reads what is due head by head, in the backend’s amounts and words; the payment waits for the terms, and paying is said to come later', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithPayments(seed);
  const bidder = await newBidder();
  await join(bidder.session, auction.id);
  await browseAs(bidder.session);

  await page.goto(auctionPagePath(auction.id));
  await openStep(page, ENTRY);

  // 2% of the opening price of 10,000 and 18% of the fee, worked out by the backend.
  expect(await amounts(page)).toEqual(['₹500.00', '₹200.00', '₹100.00', '₹18.00']);
  await expect(head(page, 'EMD').locator('[data-slot="payment-head-terms"]')).toHaveText(
    RETURNED_OR_CREDITED,
  );
  await expect(head(page, 'Bid security')).toContainText(
    'Returned after you complete the purchase.',
  );
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹818.00');
  await expect(part(page, 'payment-mode')).toHaveText('It is paid online, on this platform.');
  // The terms come first: nothing is said of paying yet.
  await expect(stepDialog(page).locator('[data-slot="step-closed"]')).toHaveText(
    'Complete “Terms and Conditions” before making this payment.',
  );
  await expect(part(page, 'payment-not-here')).toHaveCount(0);
  await closeStep(page);

  await acceptTerms(bidder.session, auction.id);
  await page.reload();
  await openStep(page, ENTRY);
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹818.00');
  await expect(part(page, 'payment-not-here')).toContainText(NOT_HERE_ONLINE);
  // The step offers no way to pay or to mark it paid.
  await expect(stepDialog(page).getByRole('button')).toHaveText(['Back to the auction', 'Close']);
  await closeStep(page);

  // The optional deposit, paid at the office, waits for the mandatory payment before it.
  await openStep(page, OFFICE);
  expect(await amounts(page)).toEqual(['₹250.00']);
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹250.00');
  await expect(part(page, 'payment-mode')).toHaveText(PAID_OUTSIDE);
  await expect(stepDialog(page).locator('[data-slot="step-closed"]')).toHaveText(
    `Complete “${ENTRY}” before making this payment.`,
  );
});

test('a payment the auctioneer entered reads as paid, with the reference and the day to check it by; the next payment then opens', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithPayments(seed);
  const { session: auctioneer } = await seed.auctioneer();
  const bidder = await newBidder();
  const participantId = await join(bidder.session, auction.id);
  await acceptTerms(bidder.session, auction.id);
  const stepId = await stepIdOf(bidder.session, auction.id, ENTRY);
  await recordDepositFor(
    auctioneer,
    { auctionId: auction.id, participantId, stepId },
    'Cheque 004512',
  );
  await browseAs(bidder.session);

  await page.goto(auctionPagePath(auction.id));
  await expect(stepRow(page, ENTRY)).toHaveAttribute('data-state', 'COMPLETED');
  await openStep(page, ENTRY);

  await expect(stepDialog(page).locator('[data-slot="step-done-for-you"]')).toContainText(
    'Entered by the auctioneer on',
  );
  await expect(part(page, 'payment-sum')).toHaveText('Paid₹818.00');
  await expect(part(page, 'payment-made')).toContainText('Paid outside the platform on');
  await expect(part(page, 'payment-made')).toContainText('Reference: Cheque 004512');
  const paidAt = Date.parse(
    (await part(page, 'payment-made').locator('time').getAttribute('datetime')) ?? '',
  );
  expect(Date.now() - paidAt).toBeLessThan(10 * 60_000);
  expect(Date.now() - paidAt).toBeGreaterThan(0);
  await expect(part(page, 'payment-mode')).toHaveCount(0);
  await expect(part(page, 'payment-not-here')).toHaveCount(0);

  await stepDialog(page)
    .getByRole('button', { name: `Next: ${OFFICE}` })
    .click();
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹250.00');
  await expect(part(page, 'payment-not-here')).toContainText(NOT_HERE_OFFLINE);
});

test('the winner of an awarded auction reads the price to pay; who did not win reads how it is worked out', async ({
  page,
  seed,
  browseAs,
}) => {
  const auctions = await seed.auctionsToRead();
  const [outbid, winner] = await seed.participants();

  await browseAs(winner.session);
  await page.goto(auctionPagePath(auctions.AWARDED.id));
  await openStep(page, 'Winning amount');
  // Two offers of the seed, a step of 100 each above the opening 10,000.
  expect(await amounts(page)).toEqual(['₹10,200.00']);
  await expect(part(page, 'payment-head-terms')).toHaveText(
    "Returned if you win but don't complete the purchase.",
  );
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹10,200.00');
  await expect(part(page, 'payment-credited')).toHaveCount(0);
  await expect(part(page, 'payment-mode')).toHaveText(PAID_OUTSIDE);
  await expect(part(page, 'payment-not-here')).toContainText(NOT_HERE_OFFLINE);

  await browseAs(outbid.session);
  await page.goto(auctionPagePath(auctions.AWARDED.id));
  await openStep(page, 'Winning amount');
  expect(await amounts(page)).toEqual(['100% of the winning price']);
  await expect(part(page, 'payment-sum')).toHaveCount(0);
  await expect(part(page, 'payment-not-here')).toHaveCount(0);
});

test('the winner’s payment says what their deposit counted towards the price took off, and what is left to pay', async ({
  page,
  seed,
  browseAs,
}) => {
  test.setTimeout(120_000);
  const bidder = await newBidder();
  const auction = await awardedAuctionWithCreditedDeposit(seed, bidder.session);
  await browseAs(bidder.session);

  await page.goto(auctionPagePath(auction.id));

  // The deposit, paid before the auction, stays to read as paid.
  await openStep(page, CREDITED_STEP_NAMES.deposit);
  await expect(part(page, 'payment-sum')).toHaveText(`Paid${formatMoney(CREDITED_DEPOSIT, 'INR')}`);
  await expect(part(page, 'payment-made')).toContainText('Reference: Cheque 000500');
  await closeStep(page);

  await openStep(page, CREDITED_STEP_NAMES.winner);
  expect(await amounts(page)).toEqual([formatMoney(auction.price, 'INR')]);
  await expect(part(page, 'payment-credited')).toHaveText(
    `Your deposits counted towards the price−${formatMoney(CREDITED_DEPOSIT, 'INR')}`,
  );
  await expect(part(page, 'payment-total')).toHaveText(
    formatMoney(auction.price - CREDITED_DEPOSIT, 'INR'),
  );
  await expect(part(page, 'payment-not-here')).toContainText(NOT_HERE_OFFLINE);
});

test.describe('on a phone, in the light theme', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('what is due fits the screen, down to the sum', async ({ page, seed, browseAs }) => {
    const auction = await publishedAuctionWithPayments(seed);
    const bidder = await newBidder();
    await join(bidder.session, auction.id);
    await acceptTerms(bidder.session, auction.id);
    await browseAs(bidder.session);
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));

    await page.goto(auctionPagePath(auction.id));
    await openStep(page, ENTRY);

    await part(page, 'payment-not-here').scrollIntoViewIfNeeded();
    await expect(part(page, 'payment-total')).toBeInViewport();
    await expect(part(page, 'payment-total')).toHaveText('₹818.00');
    const widerBy = await page.evaluate(() => {
      const dialog = document.querySelector('[data-slot="step-dialog"]')!;
      return Math.max(
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
        dialog.scrollWidth - dialog.clientWidth,
      );
    });
    expect(widerBy).toBe(0);
  });
});

test('a due amount that cannot be read is said, and read again', async ({
  page,
  seed,
  browseAs,
}) => {
  const auction = await publishedAuctionWithPayments(seed);
  const bidder = await newBidder();
  await join(bidder.session, auction.id);
  await browseAs(bidder.session);
  // No backend state gives a cut connection: the first answers of this one call are cut here.
  let cut = true;
  await page.route('**/participants/me/workflow/*/payment', (route) =>
    cut ? route.abort('connectionfailed') : route.continue(),
  );

  await page.goto(auctionPagePath(auction.id));
  await stepRow(page, ENTRY).getByRole('button').first().click();

  const problem = part(page, 'payment-problem');
  await expect(problem).toContainText('What is due could not be read.', { timeout: 30_000 });
  await expect(part(page, 'payment-step')).toHaveCount(0);

  cut = false;
  await problem.getByRole('button', { name: 'Try again' }).click();
  await expect(part(page, 'payment-sum')).toHaveText('To pay₹818.00');
});
