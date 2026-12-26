/**
 * Before the workers start: the backend runs, and the seeded administrator has a session.
 *
 * The backend is the one of `scripts/backend.mjs`. That script starts it with the mail settings
 * that keep every mail on this machine, and refuses to go on when another backend holds the port:
 * a backend started without those settings would send the mail of test users for real.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { seededAdministratorSession } from './session';

const REPO_ROOT = path.join(__dirname, '..', '..', '..', '..');
const BACKEND_SCRIPT = path.join(REPO_ROOT, 'scripts', 'backend.mjs');

/** A start on a new database takes about 100 seconds; the script itself gives up after 5 minutes. */
const START_TIMEOUT_MS = 6 * 60_000;

function startBackend(): void {
  // Answers at once when the backend already runs; its own words are shown when it refuses.
  execFileSync(process.execPath, [BACKEND_SCRIPT, 'start'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    timeout: START_TIMEOUT_MS,
  });
}

export default async function globalSetup(): Promise<void> {
  startBackend();
  // Said here, before any test starts, when the administrator cannot be signed in at all.
  await seededAdministratorSession();
}
