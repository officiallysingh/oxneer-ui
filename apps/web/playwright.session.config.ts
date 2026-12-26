import { defineConfig, devices } from '@playwright/test';
import { APP_URL } from './e2e/support/app-url';

export default defineConfig({
  testDir: './e2e',
  retries: 0,
  timeout: 90_000,
  use: {
    baseURL: APP_URL,
    trace: 'off',
    channel: 'chrome',
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
});
