'use client';

import { updateListing, type Listing, type Versioned } from '@oxneer/api';

import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';

import { detailsChangeOf, detailsRules, detailsValuesOf } from '../_lib/listing-form';
import { listingQueries } from './listingQueries';
import { namingTheRefusedField } from './listingRefusals';

/**
 * The form that changes a listing's details. It sends only what was changed, with the version
 * of the listing it holds.
 */
export function useListingEdit(id: string, opened: Versioned<Listing>) {
  const details = useVersionedEdit({
    opened,
    latest: listingQueries.detail(id),
    toValues: detailsValuesOf,
    schema: detailsRules,
    save: async (values, changed, ifMatch) => {
      const change = detailsChangeOf(values, changed);
      try {
        return await updateListing(api, id, change, ifMatch);
      } catch (refusal) {
        throw await namingTheRefusedField(refusal, change, id);
      }
    },
    invalidates: listingQueries.all,
    saved: 'Details saved',
  });

  return { details };
}
