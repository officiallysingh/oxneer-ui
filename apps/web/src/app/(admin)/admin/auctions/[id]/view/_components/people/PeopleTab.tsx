'use client';

import { RefreshCw } from 'lucide-react';
import type { Auction, Participant } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';

import { useInviteDialog } from '../../_hooks/useInviteDialog';
import { useInviteWindow } from '../../_hooks/useInviteWindow';
import { useOpenedParticipant } from '../../_hooks/useOpenedParticipant';
import { useParticipantRowActions } from '../../_hooks/useParticipantRowActions';
import { usePeopleFilters } from '../../_hooks/usePeopleFilters';
import { usePeopleTable } from '../../_hooks/usePeopleTable';
import {
  activeQueue,
  applyQueue,
  hasAnyFilter,
  type PeopleFilters,
} from '../../_lib/people-filters';
import { firstStepWaiting } from '../../_lib/people';
import { PAGE_SIZE_OPTIONS, sortOfTable, tableSortOf } from '../../_lib/people-list';
import { ParticipantDetailSheet } from './detail/ParticipantDetailSheet';
import { InviteButton } from './invite/InviteButton';
import { InviteDialog } from './invite/InviteDialog';
import { InviteWindowNote } from './invite/InviteWindowNote';
import { ParticipantActionDialogs } from './ParticipantActionDialogs';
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
  const invite = useInviteWindow(auction, list.steps);
  const inviteDialog = useInviteDialog(invite.isOffered);
  const { actions, rowActions } = useParticipantRowActions(auction, invite.window.state === 'open');
  const opened = useOpenedParticipant();
  const openDetail = (participant: Participant) => {
    if (!participant.id) return;
    // From the queue of what waits, the detail opens on the step that waits.
    const isReviewing = activeQueue(filters) === 'review';
    opened.open(participant.id, isReviewing ? firstStepWaiting(participant) : undefined);
  };
  // An open form stays when invitations close by this device's clock: the backend decides.
  const showsInviteDialog =
    inviteDialog.isOpen && invite.mayInvite && invite.window.state !== 'none';

  return (
    <section data-slot="people-tab" aria-label="Participants" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PeopleQueueTabs
          value={activeQueue(filters)}
          counts={list.counts}
          onChange={(queue) => setFilters((before) => applyQueue(before, queue))}
        />
        <div className="flex flex-1 items-center justify-end gap-3">
          {invite.mayInvite && <InviteWindowNote window={invite.window} />}
          {invite.isOffered && (
            <InviteButton onClick={inviteDialog.open} className="hidden md:inline-flex" />
          )}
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
          columns={buildPeopleColumns(list.steps, rowActions)}
          isLoading={list.isLoading}
          hideSearch
          getRowId={(participant) => participant.id ?? ''}
          onRowClick={openDetail}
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
              action={
                invite.isOffered ? (
                  <InviteButton onClick={inviteDialog.open} className="h-11" />
                ) : null
              }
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
            <ParticipantCard
              participant={participant}
              steps={list.steps}
              rowActions={rowActions}
              onOpen={openDetail}
            />
          )}
        />
      )}

      <ParticipantActionDialogs actions={actions} />

      <ParticipantDetailSheet
        auction={auction}
        participantId={opened.participantId}
        stepId={opened.stepId}
        onClose={opened.close}
      />

      {showsInviteDialog && (
        <InviteDialog auction={auction} window={invite.window} onClose={inviteDialog.close} />
      )}
    </section>
  );
}
