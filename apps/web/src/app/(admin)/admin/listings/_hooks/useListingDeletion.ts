'use client';

import { deleteListing, type Listing } from '@oxneer/api';
import { toast } from '@oxneer/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import { readListingsAgain } from './listingQueries';

/** Deletes a listing. Answers whether it is gone; whatever comes of it, the list is read again. */
export function useListingDeletion() {
  const queryClient = useQueryClient();
  // As a mutation, so that the app handles what no screen does: an ended session, a lost permission.
  const deletion = useMutation({ mutationFn: (id: string) => deleteListing(api, id) });

  return {
    isDeleting: deletion.isPending,
    remove: async (listing: Pick<Listing, 'id' | 'name'>): Promise<boolean> => {
      try {
        await deletion.mutateAsync(listing.id);
        toast.success(`${listing.name} deleted`);
        return true;
      } catch (refusal) {
        // An auction took stock of the listing since the row was read: the backend says so.
        tellProblem(refusal);
        return false;
      } finally {
        void readListingsAgain(queryClient);
      }
    },
  };
}
