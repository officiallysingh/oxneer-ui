/**
 * `npm run seed:demo`: an auctioneer, two participants, a listing and an auction in each of the
 * ten statuses on the running backend, to look at the screens with. The work is in apps/web/e2e/support/seed, which the end-to-end tests
 * use too; this file only starts it.
 */
import { seedDemo } from '../apps/web/e2e/support/seed/demo';

seedDemo(console.log).catch((problem: unknown) => {
  console.error(problem instanceof Error ? problem.message : problem);
  process.exitCode = 1;
});
