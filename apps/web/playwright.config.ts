import { defineConfig, devices } from '@playwright/test';
import { APP_URL } from './e2e/support/app-url';

/**
 * End-to-end tests against the real backend: nothing is mocked. The global setup starts the
 * backend through `scripts/backend.mjs` when it does not run yet; the web app is started here
 * (or the one already on the port is used), on the port of this checkout.
 */

/**
 * How many tests run at the same time. Playwright's own choice is half the machine's cores; a lane
 * that shares the machine with other lanes is started with `PW_WORKERS` (plans/ui/README.md).
 */
const WORKERS = process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : undefined;

/**
 * The browser. Edge is part of Windows, so nothing has to be downloaded there; elsewhere it is
 * Playwright's own Chromium (`npx playwright install chromium`). `PW_CHANNEL` names another.
 */
const BROWSER_CHANNEL =
  process.env.PW_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined);

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/support/global-setup.ts',
  fullyParallel: true,
  workers: WORKERS,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // A seeded auction needs up to 30 seconds to reach its status, before the test itself begins.
  timeout: 90_000,
  // The dev server compiles a page when it is first opened.
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: APP_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: BROWSER_CHANNEL } }],
});
