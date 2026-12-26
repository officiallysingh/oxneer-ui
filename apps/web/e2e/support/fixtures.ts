/**
 * What every end-to-end test starts from: `import { test, expect } from './support/fixtures'`.
 * The tests run against the real backend; nothing is mocked.
 */
import { test as base } from '@playwright/test';
import { createSeed, type Seed } from './seed';
import {
  type ApiSession,
  giveSessionTo,
  seededAdministratorSession,
  visitorSession,
} from './session';

interface TestFixtures {
  /** A caller of the API that is not signed in, new for each test. */
  visitor: ApiSession;
  /** Gives this test's browser the session of a user, in place of the sign-in form. */
  browseAs: (session: ApiSession) => Promise<void>;
}

interface WorkerFixtures {
  /**
   * The administrator the backend seeds (`superadmin`). Every worker of every run on this machine
   * uses the one session of this user (`seededAdministratorSession`), so a test never signs this
   * user in or out.
   */
  seededAdministrator: ApiSession;
  /**
   * What a test needs to be there before it starts. One for each worker: its auctioneer and its
   * participants are made when a test first asks for them and are shared by the worker's tests.
   */
  seed: Seed;
}

// A fixture hands its value over through its second parameter. It is named `provide` here and not
// `use` as in Playwright's documents: the lint rules of React take a call of `use` for a hook.
export const test = base.extend<TestFixtures, WorkerFixtures>({
  seededAdministrator: [
    async ({}, provide) => {
      await provide(await seededAdministratorSession());
    },
    { scope: 'worker' },
  ],

  seed: [
    async ({ seededAdministrator }, provide) => {
      await provide(createSeed(seededAdministrator));
    },
    { scope: 'worker' },
  ],

  visitor: async ({}, provide) => {
    await provide(visitorSession());
  },

  browseAs: async ({ context }, provide) => {
    await provide((session) => giveSessionTo(context, session));
  },
});

export { expect } from '@playwright/test';
