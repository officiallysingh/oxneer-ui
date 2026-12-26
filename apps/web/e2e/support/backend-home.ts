/**
 * The folder `scripts/backend.mjs` keeps for the backend it runs: its state, the mail it caught
 * (`mail/`), what the demo seed made (`seed/`) and the sessions the runs share (`e2e/`).
 *
 * A checkout that runs as a lane has no backend of its own. It is started with
 * `OXNEER_BACKEND_HOME`, the folder of the main checkout, and so reads the mail of the one sink
 * and shares the one session of the seeded administrator (plans/ui/README.md, "Running the lanes").
 */
import path from 'node:path';

const OF_THIS_CHECKOUT = path.join(__dirname, '..', '..', '..', '..', '.backend');

export const BACKEND_HOME = process.env.OXNEER_BACKEND_HOME
  ? path.resolve(process.env.OXNEER_BACKEND_HOME)
  : OF_THIS_CHECKOUT;
