'use client';

import { RefreshCw } from 'lucide-react';
import type { Auction } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';

import { usePeopleFilters } from '../../_hooks/usePeopleFilters';
import { usePeopleTable } from '../../_hooks/usePeopleTable';
import {
  activeQueue,
  applyQueue,
  hasAnyFilter,
  type PeopleFilters,
} from '../../_lib/people-filters';
import { PAGE_SIZE_OPTIONS, sortOfTable, tableSortOf } from '../../_lib/people-list';
import { ParticipantCard } from './ParticipantCard';
import { buildPeopleColumns } from './peopleColumns';
import { PeopleFilterBar } from './PeopleFilterBar';
import { PeopleFilterChips } from './PeopleFilterChips';
import { PeopleEmptyState, PeopleListSkeleton } from './PeopleListStates';
import { PeopleQueueTabs } from './PeopleQueueTabs';

/** Why the list is empty, for the words of its empty state. */
function emptyReasonOf(filters: PeopleFilters) {
  if (!hasAnyFilter(filters)) return 'nobody';
  const onlyTheQueue =
    activeQueue(filters) === 'review' &&
    filters.phrases.length === 0 &&
    filters.invitationStatuses.length === 0;
  return onlyTheQueue ? 'nothing-to-review' : 'no-match';
}

/**
 * The participants of the auction: who was invited or joined, where each invitation stands, how
 * far each is with their steps, and the queue of what waits for the auctioneer.
 */
export function PeopleTab({ auction }: { auction: Auction }) {
  const { filters, setFilters, updateFilters, resetFilters } = usePeopleFilters();
  const list = usePeopleTable(auction, filters);

  return (
    <section data-slot="people-tab" aria-label="Participants" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <PeopleQueueTabs
          value={activeQueue(filters)}
          counts={list.counts}
          onChange={(queue) => setFilters((before) => applyQueue(before, queue))}
        />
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
      </div>

      <PeopleFilterBar
        filters={filters}
        onChange={updateFilters}
        sort={list.sort}
        onSortChange={list.setSort}
        steps={list.steps}
      />

      <PeopleFilterChips
        filters={filters}
        onChange={updateFilters}
        onClearAll={resetFilters}
        steps={list.steps}
      />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what="list of participants" onRetry={list.refresh} />
      ) : (
        <DataTable
          data={list.participants}
          columns={buildPeopleColumns(list.steps)}
          isLoading={list.isLoading}
          hideSearch
          getRowId={(participant) => participant.id ?? ''}
          manualSorting
          sorting={tableSortOf(list.sort)}
          onSortingChange={(sorting) => list.setSort(sortOfTable(sorting))}
          manualPagination
          pageIndex={list.pageIndex}
          pageCount={list.totalPages}
          rowCount={list.totalRecords}
          pageSize={list.pageSize}
          onPageChange={list.setPageIndex}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageSizeChange={list.setPageSize}
          itemLabel="participants"
          loadingState={<PeopleListSkeleton />}
          emptyState={
            <PeopleEmptyState reason={emptyReasonOf(filters)} onClearFilters={resetFilters} />
          }
          mobileFooter={
            <ListMobileFooter
              action={null}
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              pageSize={list.pageSize}
              itemCount={list.participants.length}
              totalRecords={list.totalRecords}
              onPageChange={list.setPageIndex}
              isLoading={list.isLoading}
            />
          }
          renderMobileCard={(participant) => (
            <ParticipantCard participant={participant} steps={list.steps} />
          )}
        />
      )}
    </section>
  );
}
