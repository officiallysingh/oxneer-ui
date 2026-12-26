'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Lock, Plus, RefreshCw } from 'lucide-react';
import type { Role } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import Tip from '@/components/common/admin/Tip';
import { DataTable } from '@/components/common/data-table';
import { useSession } from '@/hooks/useSession';
import { copyText } from '@/lib/clipboard';

import { DeleteRoleDialog } from './_components/DeleteRoleDialog';
import type { RoleRowHandlers } from './_components/RoleActionsMenu';
import { RoleCard } from './_components/RoleCard';
import { buildRoleColumns } from './_components/roleColumns';
import { RoleEditorSheet, type RoleEditorTarget } from './_components/RoleEditorSheet';
import { RolesEmptyState, RolesListSkeleton } from './_components/RolesListStates';
import { RolesToolbar } from './_components/RolesToolbar';
import { useRoleActions } from './_hooks/useRoleActions';
import { useRolesList } from './_hooks/useRolesList';
import { mayManageRoles } from './_lib/role-actions';
import { copyOf, plural } from './_lib/role-form';
import { DEFAULT_SORT, rolesToShow, type RolesSort } from './_lib/roles-list';

/** The address that opens a role's sheet: `/admin/roles?edit=<id>`, as the Permissions screen links it. */
const OPEN_ROLE_PARAM = 'edit';

export default function RolesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams().get(OPEN_ROLE_PARAM);
  const { viewer } = useSession();
  const list = useRolesList();
  const actions = useRoleActions();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<RolesSort>(DEFAULT_SORT);
  const [creating, setCreating] = useState<Extract<RoleEditorTarget, { mode: 'create' }> | null>(
    null,
  );
  const [deleting, setDeleting] = useState<Role | null>(null);

  const mayManage = mayManageRoles(viewer);
  const rows = rolesToShow(list.roles, query, sort);
  const editor: RoleEditorTarget | null =
    creating ?? (openId ? { mode: 'open', id: openId } : null);

  const openRole = (role: Role) => {
    setCreating(null);
    router.replace(`${pathname}?${OPEN_ROLE_PARAM}=${role.id}`, { scroll: false });
  };
  const closeEditor = () => {
    setCreating(null);
    if (openId) router.replace(pathname, { scroll: false });
  };
  const createRole = (label?: string) =>
    setCreating({ mode: 'create', initial: label ? { label } : undefined });

  const handlers: RoleRowHandlers = {
    onOpen: openRole,
    onDuplicate: (role) => setCreating({ mode: 'create', initial: copyOf(role) }),
    onCopyName: (role) => copyText(role.name),
    onDelete: setDeleting,
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Roles"
        description={`Bundles of permissions you assign to users${
          list.isLoading ? '' : ` · ${plural(list.roles.length, 'role')}`
        }`}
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
            {mayManage && (
              <Button onClick={() => createRole()}>
                <Plus />
                New role
              </Button>
            )}
          </>
        }
      />

      {!mayManage && (
        <p
          role="note"
          className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          Only the highest-level administrators create, change and delete roles. You can look at
          them.
        </p>
      )}

      <RolesToolbar query={query} onQueryChange={setQuery} sort={sort} onSortChange={setSort} />

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      {list.problem && !list.hasRowsReadBefore ? (
        <ProblemState problem={list.problem} what="list of roles" onRetry={list.refresh} />
      ) : (
        <DataTable
          data={rows}
          columns={buildRoleColumns(handlers, list.groups)}
          isLoading={list.isLoading}
          hideSearch
          enableUrlState={false}
          getRowId={(role) => role.id}
          onRowClick={handlers.onOpen}
          itemLabel="roles"
          loadingState={<RolesListSkeleton />}
          emptyState={
            <RolesEmptyState
              query={query}
              onClearSearch={() => setQuery('')}
              onCreate={mayManage ? createRole : undefined}
            />
          }
          renderMobileCard={(role) => (
            <RoleCard role={role} groups={list.groups} handlers={handlers} />
          )}
        />
      )}

      <RoleEditorSheet
        target={editor}
        mayManage={mayManage}
        roles={list.roles}
        groups={list.groups}
        totalPermissions={list.permissions.length}
        onClose={closeEditor}
        onOpenRole={openRole}
      />

      <DeleteRoleDialog
        role={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={async (role) => {
          const deleted = await actions.deleteRole(role);
          if (deleted && openId === role.id) closeEditor();
          return deleted;
        }}
      />
    </div>
  );
}
