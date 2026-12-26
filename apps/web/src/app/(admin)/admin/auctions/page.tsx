'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';
import { DataTable } from '@/components/common/data-table';
import ConfirmDialog from '@/components/common/admin/ConfirmDialog';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { CancelAuctionDialog } from './_components/CancelAuctionDialog';
import { DeleteAuctionDialog } from './_components/DeleteAuctionDialog';
import type { AuctionRowHandlers } from './_components/list/AuctionActionsMenu';
import { AuctionCard } from './_components/list/AuctionCard';
import { AuctionsActiveFilterChips } from './_components/list/AuctionsActiveFilterChips';
import { AuctionsFilterBar } from './_components/list/AuctionsFilterBar';
import {
  AuctionsEmptyState,
  AuctionsListSkeleton,
  AuctionsPageSkeleton,
} from './_components/list/AuctionsListStates';
import { AuctionsStatusTabs } from './_components/list/AuctionsStatusTabs';
import { NeedsAttention, type AttentionEntry } from './_components/list/NeedsAttention';
import { buildAuctionListColumns } from './_components/list/auctionListColumns';
import { useAuctionActions, type ActedOn } from './_hooks/useAuctionActions';
import { useAuctionAttention } from './_hooks/useAuctionAttention';
import { useListingNames } from './_hooks/useListingNames';
import { useCategories } from '@/hooks/useCategories';
import { useAuctionsFilters } from './_hooks/useAuctionsFilters';
import { PAGE_SIZE_OPTIONS, useAuctionsList } from './_hooks/useAuctionsList';
import { useAuctionStatusCounts } from './_hooks/useAuctionStatusCounts';
import { auctionTitle } from './_lib/auction-display';
import { sortOfTable, tableSortOf } from './_lib/auctions-list';
import { REVIEW_STEP, setupPath } from './_lib/wizard/steps';
import {
  categoryOptions as toCategoryOptions,
  hasAnyFilter,
  pruneSubCategories,
  subCategoryOptions as toSubCategoryOptions,
} from './_lib/auctions-filters';

/** The action a dialog asks about. Running an overdue auction asks with the platform's sentence. */
type PendingAction =
  | { kind: 'cancel' | 'delete'; auction: ActedOn }
  | { kind: 'run'; auction: ActedOn; message: string }
  | null;

/** The auction of an entry of "Needs attention", as the actions take one. */
function auctionOf(entry: AttentionEntry): ActedOn {
  return { id: entry.auctionId, title: entry.title ?? '' };
}

export default function AuctionsPage() {
  const router = useRouter();
  const { filters, updateFilters, resetFilters } = useAuctionsFilters();
  const list = useAuctionsList(filters);
  const counts = useAuctionStatusCounts();
  const categories = useCategories();
  const listingNames = useListingNames(filters.listings);
  const attention = useAuctionAttention();
  const [pending, setPending] = useState<PendingAction>(null);

  // A change is not applied to the rows by hand: the rows and the tabs' counts are read again.
  const actions = useAuctionActions();

  const categoryOptions = toCategoryOptions(categories);
  const subCategoryOptions = toSubCategoryOptions(categories, filters.categories);
  const setCategories = (ids: string[]) =>
    updateFilters({
      categories: ids,
      subCategories: pruneSubCategories(categories, ids, filters.subCategories),
    });

  const createAuction = () => router.push('/admin/auctions/new');

  const handlers: AuctionRowHandlers = {
    onView: (a) => router.push(`/admin/auctions/${a.id}/view`),
    onEdit: (a) => router.push(setupPath(a.id)),
    onSchedule: (a) => router.push(setupPath(a.id, 3)),
    onReviewAndPublish: (a) => router.push(setupPath(a.id, REVIEW_STEP)),
    onCancel: (a) => setPending({ kind: 'cancel', auction: a }),
    onDelete: (a) => setPending({ kind: 'delete', auction: a }),
    busyIds: actions.busyIds,
  };

  const closeDialog = () => setPending(null);
  const pendingName = pending ? auctionTitle(pending.auction) : '';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Auctions"
        description="Set up, schedule and publish auctions"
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
            <Button className="hidden md:inline-flex" onClick={createAuction}>
              <Plus />
              New auction
            </Button>
          </>
        }
      />

      {!attention.isRead ? (
        <AuctionsPageSkeleton />
      ) : (
        <>
          <NeedsAttention
            attention={attention}
            busyIds={actions.busyIds}
            onRun={(entry) =>
              setPending({ kind: 'run', auction: auctionOf(entry), message: entry.message ?? '' })
            }
            onCancel={(entry) => setPending({ kind: 'cancel', auction: auctionOf(entry) })}
          />

          <AuctionsStatusTabs
            value={filters.status}
            counts={counts}
            onChange={(status) => updateFilters({ status })}
          />

          <AuctionsFilterBar
            filters={filters}
            onChange={updateFilters}
            onCategoriesChange={setCategories}
            categoryOptions={categoryOptions}
            subCategoryOptions={subCategoryOptions}
            listingNames={listingNames}
            sort={list.sort}
            onSortChange={list.setSort}
          />

          <AuctionsActiveFilterChips
            filters={filters}
            onChange={updateFilters}
            onCategoriesChange={setCategories}
            onClearAll={resetFilters}
            categoryOptions={categoryOptions}
            subCategoryOptions={subCategoryOptions}
            listingNames={listingNames}
          />

          {list.problem && list.hasRowsReadBefore && (
            <ErrorAlert message="The list could not be read again. It shows what was read last." />
          )}

          {list.problem && !list.hasRowsReadBefore ? (
            <ProblemState problem={list.problem} what="list of auctions" onRetry={list.refresh} />
          ) : (
            <DataTable
              data={list.auctions}
              columns={buildAuctionListColumns(handlers, attention.byAuction)}
              isLoading={list.isLoading}
              manualSorting
              sorting={tableSortOf(list.sort)}
              onSortingChange={(sorting) => list.setSort(sortOfTable(sorting))}
              hideSearch
              getRowId={(a) => a.id}
              onRowClick={handlers.onView}
              manualPagination
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              rowCount={list.totalRecords}
              pageSize={list.pageSize}
              onPageChange={list.setPageIndex}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageSizeChange={list.setPageSize}
              itemLabel="auctions"
              loadingState={<AuctionsListSkeleton />}
              emptyState={
                <AuctionsEmptyState
                  filtered={hasAnyFilter(filters)}
                  onClearFilters={resetFilters}
                  onCreate={createAuction}
                />
              }
              mobileFooter={
                <ListMobileFooter
                  action={
                    <Button className="h-11" onClick={createAuction}>
                      <Plus />
                      New auction
                    </Button>
                  }
                  pageIndex={list.pageIndex}
                  pageCount={list.totalPages}
                  pageSize={list.pageSize}
                  itemCount={list.auctions.length}
                  totalRecords={list.totalRecords}
                  onPageChange={list.setPageIndex}
                  isLoading={list.isLoading}
                />
              }
              renderMobileCard={(a) => (
                <AuctionCard auction={a} handlers={handlers} attention={attention.byAuction} />
              )}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={pending?.kind === 'run'}
        tone="default"
        title={`Run “${pendingName}” now?`}
        // The platform's own sentence: what happened, and what running it does.
        description={pending?.kind === 'run' ? pending.message : ''}
        confirmLabel="Run it now"
        onCancel={closeDialog}
        onConfirm={() => {
          if (pending?.kind === 'run') void actions.runOverdue(pending.auction);
          closeDialog();
        }}
      />

      <CancelAuctionDialog
        open={pending?.kind === 'cancel'}
        name={pendingName}
        onCancel={closeDialog}
        onConfirm={(reason) =>
          pending ? actions.cancel(pending.auction, reason) : Promise.resolve(false)
        }
      />

      <DeleteAuctionDialog
        open={pending?.kind === 'delete'}
        name={pendingName}
        onCancel={closeDialog}
        onConfirm={() => (pending ? actions.remove(pending.auction) : Promise.resolve(false))}
      />
    </div>
  );
}
