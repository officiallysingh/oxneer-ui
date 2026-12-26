'use client';

import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { listingQueries } from '../../_hooks/listingQueries';
import { listingHref } from '../../_lib/listing-actions';
import {
  CatalogueSection,
  DetailsSection,
  FilesSections,
  ReadOnlyNotice,
  StockSection,
} from './ListingSections';

interface ListingDetailsProps {
  id: string;
  /** Offers the way back to the list when the listing cannot be read: on its own page. */
  withWayBack?: boolean;
}

/**
 * A listing, read-only: its details, its stock, its files and its catalogue values, each read
 * from its own call. Used by the listing's page and by the dialog of the auction wizard.
 */
export function ListingDetails({ id, withWayBack = false }: ListingDetailsProps) {
  const read = useQuery(listingQueries.detail(id));

  if (read.data) {
    const listing = read.data.data;
    return (
      <div className="space-y-4">
        {!listing.editable && <ReadOnlyNotice />}
        <div className="grid gap-4 lg:grid-cols-2">
          <DetailsSection listing={listing} />
          <StockSection listing={listing} />
        </div>
        <FilesSections listing={listing} />
        <CatalogueSection listing={listing} />
      </div>
    );
  }
  if (read.isError) {
    return (
      <ProblemState
        problem={read.error}
        what="listing"
        onRetry={() => void read.refetch()}
        back={withWayBack ? { href: listingHref.list, label: 'Back to listings' } : undefined}
      />
    );
  }
  return (
    <div aria-busy="true" aria-label="Loading listing" className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-52 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}
