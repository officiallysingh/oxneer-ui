/** A test client for a folder that keeps the answers it recorded from the real backend beside its tests. */
import fs from 'node:fs';
import path from 'node:path';

import { createApiClient, type Api } from '../client';
import { FakeBackend } from './fake-backend';
import { responseOf, type RecordedAnswer } from './recorded';

/**
 * A client whose backend answers the given recorded answers of `answersFolder`, in order.
 * `clientAnswering` does the same for the answers of the OpenAPI folder.
 */
export function clientAnsweringFrom(
  answersFolder: string,
  ...files: string[]
): { api: Api; backend: FakeBackend } {
  const answers = files.map((file) => {
    const recorded = JSON.parse(
      fs.readFileSync(path.join(answersFolder, file), 'utf8'),
    ) as RecordedAnswer;
    return responseOf(recorded);
  });
  const backend = new FakeBackend('token', answers);
  const api = createApiClient({
    baseUrl: 'http://backend.test',
    timeZone: 'Asia/Kolkata',
    cookies: backend,
  });
  return { api, backend };
}
