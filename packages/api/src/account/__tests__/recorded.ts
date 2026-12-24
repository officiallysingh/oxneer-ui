/** The answers this folder recorded from the real backend (`answers/`), for its tests. */
import fs from 'node:fs';
import path from 'node:path';

import { createApiClient, type Api } from '../../client';
import { FakeBackend } from '../../testing/fake-backend';
import { responseOf, type RecordedAnswer } from '../../testing/recorded';

const ANSWERS = path.join(__dirname, 'answers');

export function accountAnswer(file: string): RecordedAnswer {
  return JSON.parse(fs.readFileSync(path.join(ANSWERS, file), 'utf8')) as RecordedAnswer;
}

/** A client whose backend answers the given recorded answers of this folder, in order. */
export function accountClientAnswering(...files: string[]): { api: Api; backend: FakeBackend } {
  const answers = files.map((file) => responseOf(accountAnswer(file)));
  const backend = new FakeBackend('token', answers);
  const api = createApiClient({
    baseUrl: 'http://backend.test',
    timeZone: 'Asia/Kolkata',
    cookies: backend,
  });
  return { api, backend };
}
