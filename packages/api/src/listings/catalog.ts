/**
 * What a listing tells about itself in the fields of a catalogue (a managed type of the kind
 * `CATALOGUE`): the values, by property name, for one revision of it. The listing keeps that
 * revision when the catalogue is changed later, until it is saved for a newer one.
 *
 * The file of a `FILE` property is uploaded first, to `propertyFilesOfListing` (`../files`), and
 * its id is the property's value. Such a file is the listing's while a saved value names it.
 */
import type { Api } from '../client';
import { written, type Written } from '../versioned';
import type { CatalogueValues } from './listings';

/**
 * Saves the listing's catalogue values. They replace what was saved, whole: a property left out
 * has no value afterwards, and a file no value names any more is deleted. `ifMatch` is the
 * `ETag` the listing was read at. A listing that has values keeps a catalogue: no call takes
 * them off (BF-50-14).
 *
 * Refused: 400 `validation-exception` with a violation at each refused property (`brand`,
 * `company.name`, `brands[1]`), also for a property the revision does not have; 404
 * `managed-type-not-found`, `managed-type-revision-not-found`, and `blob-not-found` for a file
 * that was not uploaded for this listing; 409 `managed-type-kind-mismatch` for a form.
 */
export async function saveListingCatalogueValues(
  api: Api,
  listingId: string,
  catalogue: CatalogueValues,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/listings/{id}', {
    params: { path: { id: listingId }, header: { 'If-Match': ifMatch } },
    body: { properties: catalogue },
  });
  return written(answer);
}
