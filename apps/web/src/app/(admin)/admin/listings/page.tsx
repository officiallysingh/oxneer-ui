'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Listing } from '@oxneer/api';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';

import { DeleteListingDialog } from './_components/list/DeleteListingDialog';
import { ListingCard } from './_components/list/ListingCard';
import { buildListingColumns, type ListingRowHandlers } from './_components/list/listingColumns';
import { ListingsFilterBar } from './_components/list/ListingsFilterBar';
import { ListingsEmptyState, ListingsListSkeleton } from './_components/list/ListingsListStates';
import { ListingsStockTabs } from './_components/list/ListingsStockTabs';
import { useListingActionStates } from './_hooks/useListingActionStates';
import { useListingDeletion } from './_hooks/useListingDeletion';
import { useListingsFilters } from './_hooks/useListingsFilters';
import { useListingsList } from './_hooks/useListingsList';
import { listingHref } from './_lib/listing-actions';
import { hasAnyFilter } from './_lib/listings-filters';

export default function ListingsPage() {
  const router = useRouter();
  const { filters, updateFilters, resetFilters } = useListingsFilters();
  const list = useListingsList(filters);
  const actions = useListingActionStates();
  const deletion = useListingDeletion();
  const [deleting, setDeleting] = useState<Listing | null>(null);

  const handlers: ListingRowHandlers = { actionsOf: actions.of, onDelete: setDeleting };
  const openListing = (listing: Listing) => router.push(listingHref.view(listing.id));
  const addLink = (className?: string) =>
    actions.mayAdd && (
      <Button asChild className={className}>
        <Link href={listingHref.new}>
          <Plus />
          New listing
        </Link>
      </Button>
    );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Listings"
        description="What auctions sell or buy, with the stock that is free and what auctions hold"
        actions={
          <>
            <Tip label="Refresh">
              <Button
                variant="outline"
                size="icon"
                onClick={list.refresh}
                disabled={list.isReading}
                aria-label="Refresh"
              >
                <RefreshCw className={cn(list.isReading && 'animate-spin')} />
              </Button>
            </Tip>
            {addLink('hidden md:inline-flex')}
          </>
        }
      />

      <ListingsStockTabs
        value={filters.stock}
        counts={list.counts}
        onChange={(stock) => updateFilters({ stock })}
      />
      <ListingsFilterBar filters={filters} onChange={updateFilters} />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what="list of listings" onRetry={list.refresh} />
      ) : (
        <DataTable
          data={list.listings}
          columns={buildListingColumns(handlers)}
          isLoading={list.isLoading}
          hideSearch
          getRowId={(listing) => listing.id}
          onRowClick={openListing}
          manualPagination
          pageIndex={list.pageIndex}
          pageCount={list.totalPages}
          rowCount={list.totalRecords}
          pageSize={list.pageSize}
          onPageChange={list.setPageIndex}
          itemLabel="listings"
          loadingState={<ListingsListSkeleton />}
          emptyState={
            <ListingsEmptyState
              filtered={hasAnyFilter(filters)}
              onClearFilters={resetFilters}
              addAction={addLink()}
            />
          }
          mobileFooter={
            <ListMobileFooter
              action={addLink('h-11')}
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              pageSize={list.pageSize}
              itemCount={list.listings.length}
              totalRecords={list.totalRecords}
              onPageChange={list.setPageIndex}
              isLoading={list.isLoading}
            />
          }
          renderMobileCard={(listing) => (
            <ListingCard
              listing={listing}
              handlers={handlers}
              onOpen={() => openListing(listing)}
            />
          )}
        />
      )}

      <DeleteListingDialog
        listing={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={(listing) => {
          setDeleting(null);
          void deletion.remove(listing);
        }}
      />
    </div>
  );
}
