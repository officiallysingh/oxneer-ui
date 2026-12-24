/**
 * Files. There is no general file address: a file is uploaded to, read from and deleted at an
 * address of what it belongs to (an auction, a listing, a workflow step). Every such place takes
 * and answers the same shapes, so these functions take the place and do the same for each.
 *
 * What a file is (`type`: IMAGE, VIDEO or DOCUMENT) the backend reads from its content, never from
 * its name: show what a read answers, not what the person picked.
 */
import type { Api } from './client';
import type { Schemas, WriteAnswer } from './types';
import { dataOf, written, type Written } from './versioned';

/** A file as a read describes it. Which details it carries depends on the place and on the viewer. */
export type StoredFile = Schemas['BlobVM'];
/** How a file is shown. An image uploaded as a document is a DOCUMENT with an image media type. */
export type FileKind = NonNullable<StoredFile['type']>;

/** A place that keeps files: the address its calls start with. Made by one of the functions below. */
export interface FilePlace {
  /** `/api/v1/auctions/65f014c3e9dc326dd15edef7/blobs` */
  readonly address: string;
}

/**
 * An auction's files. Reading gives everything the auction shows: its own files, the document of
 * its terms step and its listings' files. Uploading and deleting are for its own files, until it
 * is published.
 */
export function filesOfAuction(auctionId: string): FilePlace {
  return { address: `/api/v1/auctions/${auctionId}/blobs` };
}

/**
 * The files of an auction's workflow steps (today: the terms document). An upload belongs to no
 * step until a step is saved with its id. There is no list and no delete here: saving or deleting
 * the step removes its file.
 */
export function workflowFilesOfAuction(auctionId: string): FilePlace {
  return { address: `/api/v1/auctions/${auctionId}/workflow/blobs` };
}

/** A listing's own files: its pictures, videos and documents. */
export function filesOfListing(listingId: string): FilePlace {
  return { address: `/api/v1/listings/${listingId}/blobs` };
}

/**
 * The files of a listing's FILE properties. An upload counts once a saved property names its id.
 * There is no list and no delete here.
 */
export function propertyFilesOfListing(listingId: string): FilePlace {
  return { address: `/api/v1/listings/${listingId}/properties/blobs` };
}

export interface UploadOptions {
  /**
   * Keeps an image as a document (a photographed certificate): it is then shown among the
   * documents and can't be a thumbnail. A video sent so is refused (`blob-video-not-a-document`).
   */
  asDocument?: boolean;
}

/**
 * Uploads one file and gives its id.
 *
 * At an auction's places the upload counts as a change of the auction: `etag` is the auction's
 * next version, which its next change has to send as `If-Match`. A listing's version does not
 * move by an upload, and `etag` is null there.
 *
 * Send one file after another, never two at once to one place: of two sent at the same moment the
 * backend can refuse one with a 409 (`concurrency-failure-exception`).
 */
export async function uploadFile(
  api: Api,
  place: FilePlace,
  file: File,
  { asDocument = false }: UploadOptions = {},
): Promise<Written> {
  // The backend takes exactly one part, named `file`.
  const body = new FormData();
  body.append('file', file, file.name);

  const answer = await callsOf(api).POST<WriteAnswer>(place.address, {
    params: asDocument ? { query: { document: true } } : undefined,
    body,
  });
  return written(answer);
}

/** The files of a place that has a list (an auction, a listing). */
export async function listFiles(api: Api, place: FilePlace): Promise<StoredFile[]> {
  return dataOf(await callsOf(api).GET<StoredFile[]>(place.address));
}

/** One file's description, without its content. */
export async function getFile(api: Api, place: FilePlace, fileId: string): Promise<StoredFile> {
  return dataOf(await callsOf(api).GET<StoredFile>(`${place.address}/${fileId}`));
}

/**
 * Deletes one file. `etag` is the version of the auction or listing after the delete: an
 * auction's has moved, a listing's is the one it had.
 */
export async function deleteFile(api: Api, place: FilePlace, fileId: string): Promise<Written> {
  return written(await callsOf(api).DELETE<WriteAnswer>(`${place.address}/${fileId}`));
}

/**
 * The address of a file's content, relative to the API: put the API's address before it and use
 * it as an image's source or as a download link. The browser sends the session with it.
 */
export function fileContentAddress(place: FilePlace, fileId: string): string {
  return `${place.address}/${fileId}/download`;
}

interface Answer<T> {
  data?: T;
  response: Response;
}

interface CallOptions {
  params?: { query?: Record<string, unknown> };
  body?: FormData;
}

/**
 * The client's calls by a plain address. The typed client takes a documented path with its
 * variables (`/api/v1/auctions/{id}/blobs`); a place's address has them filled in already. So this
 * module is the one that names the shapes of its calls itself, and the contract test holds the
 * recorded answers of these calls against the document.
 */
interface CallsByAddress {
  GET<T>(address: string, options?: CallOptions): Promise<Answer<T>>;
  POST<T>(address: string, options?: CallOptions): Promise<Answer<T>>;
  DELETE<T>(address: string, options?: CallOptions): Promise<Answer<T>>;
}

function callsOf(api: Api): CallsByAddress {
  return api as unknown as CallsByAddress;
}
