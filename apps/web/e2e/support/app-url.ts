/**
 * Where the web app under test is served. A checkout that runs as a lane has a port of its own
 * (`OXNEER_WEB_PORT`, see plans/ui/README.md, "Running the lanes"); `PW_BASE_URL` names an app that
 * runs somewhere else altogether. The host is `localhost`, never `127.0.0.1`: the session cookie
 * belongs to `localhost`.
 */
const DEFAULT_WEB_PORT = '3000';

export const APP_URL =
  process.env.PW_BASE_URL ?? `http://localhost:${process.env.OXNEER_WEB_PORT ?? DEFAULT_WEB_PORT}`;

/**
 * The whole address of one of the app's paths, origin included: for a test that has to say the
 * browser stayed on the app and was not led elsewhere.
 */
export function appAddress(pathOfApp: string): string {
  return new URL(pathOfApp, APP_URL).href;
}
