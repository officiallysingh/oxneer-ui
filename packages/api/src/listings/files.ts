/**
 * The picture that stands for a listing. The listing's files themselves are read, uploaded and
 * deleted at their own place (`filesOfListing` in `../files`): an upload moves nothing of the
 * listing, and the delete of the chosen thumbnail answers the listing's next version.
 */
import type { Api } from '../client';
import type { StoredFile } from '../files';
import { isApiProblem } from '../problem';
import type { Schemas } from '../types';
import { dataOf, written, type Written } from '../versioned';

/** A listing keeps this many files of its own; one more is 409 `listing-files-limit-reached`. */
export const MAX_LISTING_FILES = 50;

/** The backend's code for a listing without any picture. */
const NO_PICTURE = 'listing-thumbnail-not-found';

/**
 * Chooses the picture that stands for the listing: one of its own files of type `IMAGE`.
 * `null` takes the choice back and keeps the file; the first picture uploaded then stands for
 * the listing again. `ifMatch` is the `ETag` the listing was read at.
 *
 * A video, a document or a picture kept as a document is 409 `listing-thumbnail-not-an-image`;
 * a file that is not the listing's own 404 `blob-not-found`.
 */
export async function chooseListingThumbnail(
  api: Api,
  listingId: string,
  fileId: string | null,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/listings/{id}', {
    params: { path: { id: listingId }, header: { 'If-Match': ifMatch } },
    // The backend reads `null` as "no choice", which its document does not say of the field.
    body: { thumbnailId: fileId } as Schemas['ListingUpdationRQ'],
  });
  return written(answer);
}

/**
 * The picture that stands for a listing, without its content: the chosen thumbnail, else the
 * first picture uploaded. Null for a listing without a picture. Needs no session.
 */
export async function getListingThumbnail(api: Api, listingId: string): Promise<StoredFile | null> {
  try {
    const answer = await api.GET('/api/v1/listings/{id}/thumbnail', {
      params: { path: { id: listingId } },
    });
    return dataOf(answer);
  } catch (refusal) {
    if (isApiProblem(refusal) && refusal.code === NO_PICTURE) return null;
    throw refusal;
  }
}
