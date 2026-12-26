'use client';

import type { Listing, Versioned } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormSection } from '@/components/common/admin/FormSection';

import { listingQueries } from '../../_hooks/listingQueries';
import { useListingEdit } from '../../_hooks/useListingEdit';
import { StockFigures } from '../ListingStock';
import { ListingDetailsForm } from './ListingDetailsForm';
import { ListingFilesSection } from './ListingFilesSection';

interface ListingEditFormProps {
  id: string;
  /** The listing as the page read it. The form is filled from it once. */
  opened: Versioned<Listing>;
}

/** What changes a listing: each part is saved by its own call, with the listing's version. */
export function ListingEditForm({ id, opened }: ListingEditFormProps) {
  const { details, actBeside, isBusy } = useListingEdit(id, opened);
  // What the form does not edit (the stock) is shown as it is now.
  const listing = useQuery(listingQueries.detail(id)).data?.data ?? opened.data;

  return (
    <div className="space-y-6">
      {details.changedElsewhere && !details.conflict && (
        <ChangedElsewhereNotice
          what="listing"
          onReload={details.reload}
          onReloadKeepingMine={details.isDirty ? details.reloadKeepingTyped : undefined}
        />
      )}
      <ListingDetailsForm edit={details} listing={listing} />
      <ListingFilesSection listingId={id} actBeside={actBeside} waits={isBusy} />
      <FormSection
        title="Stock"
        description="What is free and what auctions hold. It changes as auctions take and give back units."
      >
        <StockFigures stock={listing.quantity} />
      </FormSection>
      <ConflictDialog
        open={details.conflict}
        what="listing"
        onReloadKeepingMine={details.reloadKeepingTyped}
        onDiscardMine={details.reload}
      />
    </div>
  );
}
