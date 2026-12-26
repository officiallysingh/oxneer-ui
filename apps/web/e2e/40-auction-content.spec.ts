/**
 * What the auction page tells about the auction itself (K.4, K.6): its pictures and documents,
 * what it offers, how it works, and every time in the viewer's zone with the auction's beside it.
 * The files are uploaded to the real backend and read by a visitor, who may read a public
 * auction's without signing in.
 */
import {
  actionPanel,
  auctionPagePath,
  publishedAuctionWithFiles,
  publishedBundleAuction,
  SEEDED_FILES,
} from './40-support';
import { expect, test } from './support/fixtures';

const gallery = '[data-slot="auction-gallery"]';
const documents = '[data-slot="auction-documents"]';
const items = '[data-slot="auction-item"]';

test('a visitor looks at the pictures, reads what is on offer and downloads a document', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWithFiles(seed, seededAdministrator);

  await page.goto(auctionPagePath(auction.id));

  // The pictures: the listing's and the auction's own. The one kept as a document is not among them.
  const pictures = page.locator(gallery);
  const large = pictures.getByRole('img', { name: `${auction.title}: picture 1 of 2` });
  await expect(large).toBeVisible();
  await expect
    .poll(() => large.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(pictures.getByRole('button')).toHaveCount(2);

  await pictures.getByRole('button', { name: 'Show picture 2 of 2' }).click();
  const second = pictures.getByRole('img', { name: `${auction.title}: picture 2 of 2` });
  await expect(second).toBeVisible();
  await expect
    .poll(() => second.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(pictures.getByRole('button', { name: 'Show picture 2 of 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // What is on offer: the item, with the picture of its listing.
  const item = page.locator(items);
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Phone for SCHEDULED');
  await expect(item).toContainText('Quantity: 1');
  await expect
    .poll(() => item.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  // The documents, each with where it comes from.
  const list = page.locator(documents);
  const rowOf = (name: string) => list.getByRole('listitem').filter({ hasText: name });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(rowOf(SEEDED_FILES.listingDocument)).toContainText('About the item');
  await expect(rowOf(SEEDED_FILES.termsDocument)).toContainText('Terms');
  await expect(rowOf(SEEDED_FILES.auctionDocument)).not.toContainText('About the item');
  // A picture the auctioneer keeps as a document is listed with the documents.
  await expect(rowOf(SEEDED_FILES.pictureKeptAsDocument)).toContainText('Document');
  await expect(list.getByRole('button', { name: /Delete/ })).toHaveCount(0);

  const downloading = page.waitForEvent('download');
  await list.getByRole('link', { name: `Download ${SEEDED_FILES.auctionDocument}` }).click();
  expect((await downloading).suggestedFilename()).toBe(SEEDED_FILES.auctionDocument);
});

test('an auction without files shows no gallery and no documents, and still what is on offer', async ({
  page,
  seed,
}) => {
  const auction = await seed.auction('PUBLISHED');
  const answered = page.waitForResponse((answer) =>
    new URL(answer.url()).pathname.endsWith(`${auction.id}/blobs`),
  );

  await page.goto(auctionPagePath(auction.id));

  expect((await answered).status()).toBe(200);
  await expect(page.locator(items)).toHaveCount(1);
  await expect(page.getByLabel('Loading pictures')).toHaveCount(0);
  await expect(page.locator(gallery)).toHaveCount(0);
  await expect(page.locator(documents)).toHaveCount(0);
  // The listing has no picture: its place holds a mark, not a broken image.
  await expect(page.locator(items).locator('img')).toHaveCount(0);
});

test('a bundle names every item, and that one winner takes them all', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedBundleAuction(seed, seededAdministrator);

  await page.goto(auctionPagePath(auction.id));

  await expect(
    page.getByText(`${auction.unitName}: 2 items, offered together. One winner takes them all.`),
  ).toBeVisible();
  await expect(page.locator(items)).toHaveCount(2);
  // The backend lists a bundle's items in an order of its own.
  for (const name of auction.itemNames) {
    await expect(page.locator(items).filter({ hasText: name })).toHaveCount(1);
  }
  await expect(actionPanel(page)).toContainText('₹12,000.00');
});

test.describe('a viewer in another time zone', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('reads every time of the panel as their own, with the auction’s beside it', async ({
    page,
    seed,
  }) => {
    const auction = await seed.auction('PUBLISHED');

    await page.goto(auctionPagePath(auction.id));

    const times = actionPanel(page).locator('[data-slot="date-time"]');
    await expect(times).toHaveCount(2);
    for (const time of await times.all()) {
      // New York's winter time, as the app writes a zone that has no short name of its own.
      await expect(time).toContainText('GMT-5 (your time)');
      await expect(time).toContainText('IST (auction time)');
    }
    await expect(page.getByText('Asia/Kolkata')).toBeVisible();
  });
});

test('files that cannot be read are said in their place, and the auction is still shown', async ({
  page,
  seed,
  seededAdministrator,
}) => {
  const auction = await publishedAuctionWithFiles(seed, seededAdministrator);
  const isItsFiles = (url: URL) => url.pathname.endsWith(`${auction.id}/blobs`);
  // No backend answers like this, so the connection is cut in the browser, for this one call.
  await page.route(isItsFiles, (route) => route.abort());

  await page.goto(auctionPagePath(auction.id));

  const problem = page.locator('[data-slot="auction-files-problem"]');
  await expect(problem).toContainText('could not be read', { timeout: 30_000 });
  await expect(actionPanel(page)).toHaveAttribute('data-state', 'VISITOR');
  await expect(page.locator(items)).toHaveCount(1);

  await page.unroute(isItsFiles);
  await problem.getByRole('button', { name: 'Try again' }).click();

  await expect(page.locator(gallery)).toBeVisible();
  await expect(problem).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the gallery and the documents fit the screen', async ({
    page,
    seed,
    seededAdministrator,
  }) => {
    const auction = await publishedAuctionWithFiles(seed, seededAdministrator);

    await page.goto(auctionPagePath(auction.id));
    await expect(page.locator(gallery)).toBeVisible();
    await expect(page.locator(documents)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
