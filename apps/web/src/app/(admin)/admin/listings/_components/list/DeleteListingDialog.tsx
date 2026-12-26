'use client';

import type { Listing } from '@oxneer/api';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

interface DeleteListingDialogProps {
  /** The listing to delete. Null when the dialog is closed. */
  listing: Listing | null;
  onCancel: () => void;
  onConfirm: (listing: Listing) => void;
}

/** Asks before a listing is deleted, and says what goes with it. */
export function DeleteListingDialog({ listing, onCancel, onConfirm }: DeleteListingDialogProps) {
  return (
    <ConfirmDialog
      open={listing !== null}
      title={`Delete ${listing?.name ?? 'listing'}?`}
      description="Its pictures, videos, documents and catalogue values are deleted with it. This can’t be undone."
      confirmLabel="Delete listing"
      onConfirm={() => {
        if (listing) onConfirm(listing);
      }}
      onCancel={onCancel}
    />
  );
}
