'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2, RefreshCw, UserPlus } from 'lucide-react';
import type { User } from '@oxneer/api';
import { Button, cn, toast } from '@oxneer/ui';
import { DataTable } from '@/components/common/data-table';
import { Can } from '@/components/common/admin/Can';
import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ListMobileFooter } from '@/components/common/admin/ListMobileFooter';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { ActiveFilterChips } from './_components/ActiveFilterChips';
import { DeleteUserDialog } from './_components/DeleteUserDialog';
import type { UserRowHandlers } from './_components/UserActionsMenu';
import { UserCard } from './_components/UserCard';
import { buildUserColumns } from './_components/userColumns';
import { UserDetailsSheet } from './_components/UserDetailsSheet';
import { UsersBulkBar } from './_components/UsersBulkBar';
import { UsersFilterBar } from './_components/UsersFilterBar';
import { UsersEmptyState, UsersListSkeleton } from './_components/UsersListStates';
import { UsersStatusTabs } from './_components/UsersStatusTabs';
import { useRowSelectionOf } from '@/hooks/admin';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';
import { useAccessCatalog } from './_hooks/useAccessCatalog';
import { useUserActions } from './_hooks/useUserActions';
import { useUsersFilters } from './_hooks/useUsersFilters';
import { useUsersTable } from './_hooks/useUsersTable';
import { useUserById } from './_hooks/useUserById';
import { exportMessage, exportUsersCsv, wasCutOff } from './_lib/export-users';
import { bulkUserActions } from './_lib/user-actions';
import { activeStatusTab, applyStatusTab, hasAnyFilter } from './_lib/users-filters';
import { PAGE_SIZE_OPTIONS, sortOfTable, tableSortOf } from './_lib/users-list';

export default function UsersPage() {
  const router = useRouter();
  const { filters, setFilters, updateFilters, resetFilters, viewId, setViewId } = useUsersFilters();
  const list = useUsersTable(filters);
  const { roles, roleOptions, permissionOptions } = useAccessCatalog();

  const { rowSelection, setRowSelection } = useRowSelectionOf(list.pageKey);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [exporting, setExporting] = useState(false);

  const { viewer } = useSession();
  // A change is not applied to the rows by hand: the actions read the list and the counts again.
  const actions = useUserActions();

  const handlers: UserRowHandlers = {
    onView: (u) => setViewId(u.id),
    onEdit: (u) => router.push(`/admin/users/${u.id}/edit`),
    onManageAccess: (u) => router.push(`/admin/users/${u.id}/edit#access`),
    onResetPassword: actions.resetPassword,
    onToggleEnabled: (u) => actions.setEnabled([u], !u.enabled),
    onUnlock: actions.unlock,
    onDelete: setDeleting,
    busyIds: actions.busyIds,
  };

  const selectedUsers = list.users.filter((u) => rowSelection[u.id]);
  const viewingUser = useUserById(
    viewId,
    list.users.find((u) => u.id === viewId),
  );
  const filtered = hasAnyFilter(filters);

  const addUser = () => router.push('/admin/users/new');

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await exportUsersCsv(filters);
      // A file that holds fewer users than the list counts must not read as the whole list.
      const say = wasCutOff(result) ? toast.warning : toast.success;
      say(exportMessage(result));
    } catch {
      toast.error('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        description="Manage registered users and their access"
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
            <Button
              variant="outline"
              onClick={handleExport}
              disabled={exporting || list.totalRecords === 0}
            >
              {exporting ? <Loader2 className="animate-spin" /> : <Download />}
              Export
            </Button>
            <Can permission={P.users.create}>
              <Button className="hidden md:inline-flex" onClick={addUser}>
                <UserPlus />
                Add user
              </Button>
            </Can>
          </>
        }
      />

      <UsersStatusTabs
        value={activeStatusTab(filters)}
        counts={list.counts}
        onChange={(tab) => setFilters((prev) => applyStatusTab(prev, tab))}
      />

      <UsersFilterBar
        filters={filters}
        onChange={updateFilters}
        sort={list.sort}
        onSortChange={list.setSort}
        roleOptions={roleOptions}
        permissionOptions={permissionOptions}
      />

      <ActiveFilterChips
        filters={filters}
        onChange={updateFilters}
        onClearAll={resetFilters}
        roleOptions={roleOptions}
        permissionOptions={permissionOptions}
      />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {selectedUsers.length > 0 && (
        <UsersBulkBar
          count={selectedUsers.length}
          actions={bulkUserActions(viewer)}
          roles={roles}
          busy={selectedUsers.some((u) => actions.busyIds.has(u.id))}
          onEnable={() => actions.setEnabled(selectedUsers, true)}
          onDisable={() => actions.setEnabled(selectedUsers, false)}
          onAssignRole={(role) => actions.assignRole(selectedUsers, role)}
          onClear={() => setRowSelection({})}
        />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what="list of users" onRetry={list.refresh} />
      ) : (
        <DataTable
          data={list.users}
          columns={buildUserColumns(handlers)}
          isLoading={list.isLoading}
          hideSearch
          getRowId={(u) => u.id}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowClick={handlers.onView}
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
          itemLabel="users"
          loadingState={<UsersListSkeleton />}
          emptyState={<UsersEmptyState filtered={filtered} onClearFilters={resetFilters} />}
          mobileFooter={
            <ListMobileFooter
              action={
                <Can permission={P.users.create}>
                  <Button className="h-11" onClick={addUser}>
                    <UserPlus />
                    Add user
                  </Button>
                </Can>
              }
              pageIndex={list.pageIndex}
              pageCount={list.totalPages}
              pageSize={list.pageSize}
              itemCount={list.users.length}
              totalRecords={list.totalRecords}
              onPageChange={list.setPageIndex}
              isLoading={list.isLoading}
            />
          }
          renderMobileCard={(u) => (
            <UserCard
              user={u}
              handlers={handlers}
              selected={!!rowSelection[u.id]}
              onSelectedChange={(selected) =>
                setRowSelection((prev) => ({ ...prev, [u.id]: selected }))
              }
            />
          )}
        />
      )}

      <UserDetailsSheet user={viewingUser} handlers={handlers} onClose={() => setViewId(null)} />

      <DeleteUserDialog
        user={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={async (u) => {
          const deleted = await actions.deleteUser(u);
          if (deleted && viewId === u.id) setViewId(null);
          return deleted;
        }}
      />
    </div>
  );
}
