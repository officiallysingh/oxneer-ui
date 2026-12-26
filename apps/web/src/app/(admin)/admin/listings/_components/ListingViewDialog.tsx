'use client';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { listingQueries } from '../_hooks/listingQueries';
import { ListingDetails } from './view/ListingDetails';

interface ListingViewDialogProps {
  /** The listing to show. Null when the dialog is closed. */
  listingId: string | null;
  onClose: () => void;
}

/** A listing, read-only, over another screen: the auction wizard shows what a unit is made of. */
export function ListingViewDialog({ listingId, onClose }: ListingViewDialogProps) {
  return (
    <Dialog
      open={listingId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] max-w-4xl overflow-y-auto">
        {listingId && <ListingInDialog id={listingId} />}
      </DialogContent>
    </Dialog>
  );
}

function ListingInDialog({ id }: { id: string }) {
  const listing = useQuery(listingQueries.detail(id)).data?.data;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{listing?.name ?? 'Listing'}</DialogTitle>
        <DialogDescription>
          The listing as it is now: its stock, its files and its catalogue values.
        </DialogDescription>
      </DialogHeader>
      <ListingDetails id={id} />
    </>
  );
}
