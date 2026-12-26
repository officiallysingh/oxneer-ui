/** What the specs of track 50 share: how a spec knows what a page sent, and what the backend refused it. */
import type { Page, Request } from '@playwright/test';

/** Whether a request is this write: the method and the path of the backend. */
export function isWrite(method: string, path: string) {
  return (request: Request) =>
    request.method() === method && new URL(request.url()).pathname === path;
}

/**
 * Collects every answer of 400 and above the page gets from now on. A screen asks the backend
 * for nothing its viewer may not have, so for a reader the list stays empty.
 */
export function refusalsTo(page: Page): string[] {
  const refused: string[] = [];
  page.on('response', (answer) => {
    if (answer.status() >= 400) refused.push(`${answer.status()} ${answer.url()}`);
  });
  return refused;
}
