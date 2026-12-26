import { ApiProblem, isApiProblem, listListings } from '@oxneer/api';

import {
  namingWhatIsTaken,
  type FoundTemplate,
  type SentUniqueFields,
} from '@/app/(admin)/admin/metadata/_hooks/templateRefusals';
import { api } from '@/lib/api';

import { MAX_PHRASES } from '../_lib/listings-filters';

/** Enough to hold the one listing whose name or description is all of the searched words. */
const FOUND_AT_MOST = 50;

async function findListings(words: string): Promise<FoundTemplate[]> {
  const phrases = words.split(' ').filter(Boolean).slice(0, MAX_PHRASES);
  const page = await listListings(api, { phrases, size: FOUND_AT_MOST });
  return page.content.map(({ id, name, description }) => ({ id, name, description }));
}

/** The backend's code for a sub-category that is not there (any more). */
const SUB_CATEGORY_GONE = 'sub-category-not-found';

/** What of a save the backend can refuse without naming its field. */
export interface SentListingFields extends SentUniqueFields {
  subCategory?: string;
}

/**
 * The refusal of a listing's save, at the field it is about where the backend names none
 * (BF-50-12): a name or a description another listing has is 409 `conflict`, a sub-category
 * that was deleted meanwhile 404 `sub-category-not-found`. `ownId` is the listing being changed.
 */
export function namingTheRefusedField(
  refusal: unknown,
  sent: SentListingFields,
  ownId?: string,
): Promise<unknown> {
  if (isApiProblem(refusal) && refusal.code === SUB_CATEGORY_GONE && sent.subCategory) {
    return Promise.resolve(
      new ApiProblem({
        status: refusal.status,
        code: refusal.code,
        title: refusal.title,
        detail: refusal.detail,
        violations: [
          { field: 'subCategory', message: 'This sub-category no longer exists. Choose another.' },
        ],
      }),
    );
  }
  return namingWhatIsTaken(refusal, sent, findListings, 'listing', ownId);
}
