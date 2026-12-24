/**
 * The navbar of the public pages for someone who is signed in: their picture, read from the
 * address the backend gives, and the way into the admin they may enter.
 */
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';
import { ONE_DOT_PNG } from './support/pictures';

test('an auctioneer sees their picture, and "Admin panel" opens the area they may enter', async ({
  page,
  browseAs,
  seed,
}) => {
  // An auctioneer runs auctions and has no Users area.
  const auctioneer = await seed.auctioneer();
  await auctioneer.session.api.PATCH('/api/v1/users/me', {
    body: { profilePicture: ONE_DOT_PNG },
  });
  await browseAs(auctioneer.session);

  await page.goto(ROUTES.home);

  const account = page.getByRole('navigation').locator('button:has([data-slot="user-avatar"])');
  const picture = account.locator('img');
  await expect(picture).toHaveAttribute(
    'src',
    /^http:\/\/localhost:8090\/api\/v1\/users\/.+\/profile-picture/,
  );
  // It is a picture the browser could read, not a broken one.
  await expect
    .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);

  // The profile page shows the same saved picture where it can be changed.
  await page.goto('/profile');
  const saved = page.getByRole('main').locator('img[data-slot="picture"]').first();
  await expect(saved).toHaveAttribute(
    'src',
    /^http:\/\/localhost:8090\/api\/v1\/users\/.+\/profile-picture/,
  );
  await expect
    .poll(() => saved.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);

  await account.click();
  await page.getByRole('menuitem', { name: 'Admin panel' }).click();

  await expect(page).toHaveURL(new RegExp(`${ROUTES.admin}/auctions$`));
  await expect(page.getByRole('heading', { name: 'Auctions', level: 1 })).toBeVisible();
});
