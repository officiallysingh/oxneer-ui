'use client';

import type { Listing } from '@oxneer/api';

import { useSession } from '@/hooks/useSession';

import { listingActions, mayAddListing } from '../_lib/listing-actions';

/** The action table for the signed-in viewer. */
export function useListingActionStates() {
  const { viewer } = useSession();
  return {
    mayAdd: mayAddListing(viewer),
    of: (listing: Pick<Listing, 'editable' | 'quantity'>) => listingActions(viewer, listing),
  };
}
