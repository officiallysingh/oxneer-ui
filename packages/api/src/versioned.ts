/**
 * Versions. A record that is changed with `If-Match` is read together with its `ETag`, and every
 * change answers the next one. These two helpers are the only place that reads the header.
 */
import type { WriteAnswer } from './types';

/** A record with the version it was read at. The form that shows it sends `etag` back as `If-Match`. */
export interface Versioned<T> {
  data: T;
  /** The `ETag` as it came, quotes included: `"7"`. */
  etag: string;
}

/** What a create, change or action leaves behind. */
export interface Written {
  /** The id of the new record, on a create. */
  id?: string;
  /** The record's version after the change, or null when the call answers none. */
  etag: string | null;
}

/** The part of an openapi-fetch answer these helpers read. A failed call never gets here: the client throws. */
interface Answer<T> {
  data?: T;
  response: Response;
}

/** The body of a successful call. */
export function dataOf<T>(answer: Answer<T>): T {
  if (answer.data === undefined) {
    throw new Error(`${describe(answer.response)} answered no body`);
  }
  return answer.data;
}

/** The record of a read, with its version. */
export function versioned<T>(answer: Answer<T>): Versioned<T> {
  const etag = answer.response.headers.get('ETag');
  if (!etag) {
    // Either the call has no version, or the backend no longer lets the browser read the header.
    throw new Error(`${describe(answer.response)} answered no ETag`);
  }
  return { data: dataOf(answer), etag };
}

/** The id and the next version a write answered. */
export function written(answer: Answer<WriteAnswer>): Written {
  return {
    id: answer.data?.id ?? undefined,
    etag: answer.response.headers.get('ETag'),
  };
}

function describe(response: Response): string {
  return response.url ? new URL(response.url).pathname : 'The call';
}
