'use client';

import type { Listing, Versioned } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormSection } from '@/components/common/admin/FormSection';

import { listingQueries } from '../../_hooks/listingQueries';
import { useListingEdit } from '../../_hooks/useListingEdit';
import { StockFigures } from '../ListingStock';
import { ListingCatalogueForm } from './ListingCatalogueForm';
import { ListingDetailsForm } from './ListingDetailsForm';
import { ListingFilesSection } from './ListingFilesSection';

interface ListingEditFormProps {
  id: string;
  /** The listing as the page read it. The form is filled from it once. */
  opened: Versioned<Listing>;
}

/**
 * What changes a listing: its details, its files and its catalogue values. Each part is saved by
 * its own call, with the one version the listing has.
 */
export function ListingEditForm({ id, opened }: ListingEditFormProps) {
  const edit = useListingEdit(id, opened);
  const { details, catalogue } = edit;
  // What the form does not edit (the stock) is shown as it is now.
  const listing = useQuery(listingQueries.detail(id)).data?.data ?? opened.data;

  return (
    <div className="space-y-6">
      {edit.changedElsewhere && !edit.conflict && (
        <ChangedElsewhereNotice
          what="listing"
          onReload={edit.reload}
          onReloadKeepingMine={edit.hasTyped ? edit.reloadKeepingTyped : undefined}
        />
      )}
      <ListingDetailsForm edit={details} listing={listing} waits={catalogue.edit.isSaving} />
      <ListingFilesSection listingId={id} actBeside={edit.actBeside} waits={edit.isBusy} />
      <ListingCatalogueForm
        listingId={id}
        catalogue={catalogue}
        saved={listing.catalogueValues}
        waits={details.isSaving || details.isActingBeside}
      />
      <FormSection
        title="Stock"
        description="What is free and what auctions hold. It changes as auctions take and give back units."
      >
        <StockFigures stock={listing.quantity} />
      </FormSection>
      <ConflictDialog
        open={edit.conflict}
        what="listing"
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
    </div>
  );
}
