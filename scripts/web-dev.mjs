#!/usr/bin/env node
/**
 * Starts the web app's dev server on the port of this checkout: OXNEER_WEB_PORT, or 3000.
 *
 * Several checkouts of this repo run side by side as lanes (plans/ui/README.md, "Running the
 * lanes"), each with a dev server of its own. Node reads the variable here, so the one "dev"
 * script of apps/web works in cmd, PowerShell and bash alike.
 *
 * Run from apps/web (its "dev" script does).
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const DEFAULT_PORT = '3000';

function webPort() {
  const port = process.env.OXNEER_WEB_PORT ?? DEFAULT_PORT;
  if (!/^\d{2,5}$/.test(port)) {
    console.error(`OXNEER_WEB_PORT must be a port number; it is "${port}".`);
    process.exit(2);
  }
  return port;
}

// Next's own program, found from the app's folder and run by this Node: no shell, no .cmd shim.
const requireFromApp = createRequire(path.join(process.cwd(), 'package.json'));
const next = requireFromApp.resolve('next/dist/bin/next');

const server = spawn(process.execPath, [next, 'dev', '-H', '0.0.0.0', '-p', webPort()], {
  stdio: 'inherit',
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal));
}
server.on('close', (code) => process.exit(code ?? 0));
