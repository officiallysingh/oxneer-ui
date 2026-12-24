---
name: run-web
description: Use when starting, opening, driving or screenshotting the Oxneer web app, including admin pages that need a signed-in user, or when confirming a UI change in a real browser at desktop or mobile width, in dark or light theme.
---

# Running and viewing the Oxneer web app

A screen is checked against the real backend. A page fed by a mocked API shows what the mock says, so never call such a check verified.

## 1. Start it

**The web app.** Check `http://localhost:3000` first and reuse a running server. If it's down, run `npm run dev -w @oxneer/web` from the repo root in the background.

**The backend** (`../oxneer`, served at `http://localhost:8090`) is run by `scripts/backend.mjs`, which changes no file of the backend project:

| Command                           | What it does                                              |
| --------------------------------- | --------------------------------------------------------- |
| `node scripts/backend.mjs status` | what is running, and who started it                       |
| `node scripts/backend.mjs start`  | the mail sink, then the backend; returns when it is ready |
| `node scripts/backend.mjs stop`   | ends only what the script started                         |
| `node scripts/backend.mjs reset`  | stop, drop the database `oxneer`, start                   |
| `node scripts/backend.mjs build`  | build the backend without its integration tests           |

A backend the user runs from their IDE is theirs: use it, and ask before ending it. `reset` empties the dev database, so use it only when the data is in the way; `npm run seed:demo` then gives an auctioneer, two participants, a listing and an auction in each status to look at. The Playwright run starts the backend itself when it is down.

## 2. Get past the sign-in

The sign-in page is `/sign-in`. Admin and profile routes need a signed-in user. Never ask for a password in chat, and never print one: the seed keeps its users' passwords out of the repo.

| Need                          | Do this                                                                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Look at a screen, or check it | A temporary spec with a seeded user (below).                                                                                                                     |
| The user's own data, by hand  | Open `/sign-in` with the Playwright MCP and ask the user to sign in in that window. The MCP keeps its browser profile, so the sign-in survives between sessions. |

**A temporary spec.** Write `apps/web/e2e/zz-look.spec.ts`, run it with `npm run e2e -w @oxneer/web -- zz-look`, and delete it before you commit:

```ts
import { ROUTES } from '@/lib/routes';
import { expect, test } from './support/fixtures';

test.use({ viewport: { width: 390, height: 844 } });

test('look', async ({ page, browseAs, seed }) => {
  const auctioneer = await seed.auctioneer();
  await browseAs(auctioneer.session);
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto(`${ROUTES.admin}/auctions?status=live`);
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.screenshot({ path: '<scratchpad>/auctions-live-light-390.png' });

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  console.log(`wider than the screen by ${overflow}px; console errors: ${JSON.stringify(errors)}`);
});
```

- `browseAs(session)` signs the page in as that user. `seededAdministrator` is the superadmin; `seed.auctioneer()` and `seed.participants()` are users of their own; `seedStaffUser` and `seedRole` (`e2e/support/seed/users.ts`) make a user with exactly the permissions a look needs.
- Data: `seed.auctionsToRead()` (one auction in each of the ten statuses), `seed.auction(status)`, `seed.auctionAboutToRun()` (published, live in twelve seconds, failed fifteen later), `seed.listing()`; mail with `inboxOf(email)` (`e2e/support/mail.ts`).
- A list shows a state twice, once for the table and once for the phone's cards: add `.filter({ visible: true })` to a locator that finds both.
- A run signs the seeded superadmin in anew, which ends that user's session in any other browser.
- What no backend answers (a slow answer, a cut connection) is made with `page.route` on that one call, and said in the test.

## 3. Look at it

- Sizes: 1440×900 (desktop) and 390×844 (mobile); with the MCP `browser_resize`, in a spec `test.use({ viewport })` or `page.setViewportSize`.
- Theme: dark is the default. Light is `localStorage.setItem('theme', 'light')` before the page loads (`page.addInitScript`, or `browser_evaluate` and a reload).
- Read the screenshot, not only the test's result: a look finds what no assertion asked for (a row wider than its table, a chosen tab outside the strip).
- Read the console after each page load. A hydration or React error there is a bug, even if the page looks right.
- Measure `scrollWidth - clientWidth` of the document: more than 0 on a phone is a layout bug.
