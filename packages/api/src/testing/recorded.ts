/** Reads the answers recorded from the real backend (openapi/answers), for tests. */
import fs from 'node:fs';
import path from 'node:path';

const ANSWERS = path.join(__dirname, '..', '..', 'openapi', 'answers');

export interface RecordedAnswer {
  method: string;
  path: string;
  status: number;
  etag: string | null;
  body: unknown;
  /** The `Location` of a create, where it was recorded. */
  location?: string;
  /** A download: the body is not kept, only what the answer said of it. */
  bytes?: { contentType: string; disposition: string; size: number };
}

/** The file names of every recorded answer, in the order they were recorded. */
export function recordedAnswerFiles(): string[] {
  return fs
    .readdirSync(ANSWERS)
    .filter((file) => file.endsWith('.json'))
    .sort();
}

export function recordedAnswer(file: string): RecordedAnswer {
  return JSON.parse(fs.readFileSync(path.join(ANSWERS, file), 'utf8')) as RecordedAnswer;
}

/** The recorded answer as the `Response` a `fetch` would give. */
export function responseOf(answer: RecordedAnswer): Response {
  const isProblem = answer.status >= 400;
  const headers = new Headers({
    'Content-Type': isProblem ? 'application/problem+json' : 'application/json',
  });
  if (answer.etag) headers.set('ETag', answer.etag);
  if (answer.location) headers.set('Location', answer.location);
  return new Response(JSON.stringify(answer.body), { status: answer.status, headers });
}
