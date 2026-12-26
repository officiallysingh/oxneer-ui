'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, Tabs, TabsList, TabsTrigger, cn } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import PageHeader from '@/components/common/admin/PageHeader';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import { TabCount } from '@/components/common/admin/TabCount';
import Tip from '@/components/common/admin/Tip';
import { copyText } from '@/lib/clipboard';

import type { PermissionRowHandlers } from './_components/PermissionActionsMenu';
import { PermissionEditorSheet } from './_components/PermissionEditorSheet';
import {
  PermissionsEmptyState,
  PermissionsListSkeleton,
} from './_components/PermissionsListStates';
import { PermissionsTable } from './_components/PermissionsTable';
import { usePermissionsList } from './_hooks/usePermissionsList';
import { searchedGroups, unusedIn } from './_lib/permission-usage';

/** `unused`: the permissions no role includes. Offered only to a viewer who is shown roles. */
type View = 'all' | 'unused';

const NOTHING_COLLAPSED: ReadonlySet<string> = new Set();

export default function PermissionsPage() {
  const list = usePermissionsList();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(NOTHING_COLLAPSED);
  const [openId, setOpenId] = useState<string | null>(null);

  const searching = query.trim().length > 0;
  const unusedGroups = unusedIn(list.groups, list.usedBy);
  const shownView: View = list.showsRoles ? view : 'all';
  const groups = searchedGroups(shownView === 'unused' ? unusedGroups : list.groups, query);
  const unusedCount = unusedGroups.reduce((count, group) => count + group.permissions.length, 0);
  const resourceCount = list.groups.filter((group) => group.key).length;
  // The sheet shows the permission as the list has it now, also after its own save.
  const opened = list.permissions.find((permission) => permission.id === openId) ?? null;

  const allExpanded = collapsed.size === 0;
  const toggleGroup = (key: string) =>
    setCollapsed((before) => {
      const next = new Set(before);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const handlers: PermissionRowHandlers = {
    onOpen: (permission) => setOpenId(permission.id),
    onCopyName: (permission) => copyText(permission.name),
  };

  const emptyKind = searching ? 'no-results' : shownView === 'unused' ? 'all-used' : 'none';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Permissions"
        description={
          list.isLoading
            ? 'The individual actions roles are built from'
            : `The individual actions roles are built from · ${list.permissions.length} permissions in ${resourceCount} ${resourceCount === 1 ? 'resource' : 'resources'}`
        }
        actions={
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
        }
      />

      <p className="text-sm text-muted-foreground">
        Permissions are part of the platform: none can be added or deleted. You can change how one
        is called and described.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <QuickSearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by label, name or description"
          ariaLabel="Search permissions"
          shortcutKey="/"
          className="max-w-[520px] flex-[1_1_280px]"
        />
        {list.showsRoles && (
          <Tabs value={view} onValueChange={(chosen) => setView(chosen as View)}>
            <TabsList className="h-10" aria-label="Show">
              <TabsTrigger value="all" className="group gap-2">
                All
                <TabCount n={list.isLoading ? undefined : list.permissions.length} />
              </TabsTrigger>
              <TabsTrigger value="unused" className="group gap-2">
                Not in any role
                <TabCount n={list.isLoading ? undefined : unusedCount} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        <div className="hidden flex-1 md:block" />
        {!searching && groups.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setCollapsed(
                allExpanded ? new Set(list.groups.map((group) => group.key)) : NOTHING_COLLAPSED,
              )
            }
          >
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </Button>
        )}
      </div>

      {list.problem && list.hasRowsReadBefore && (
        <ErrorAlert message="The list could not be read again. It shows what was read last." />
      )}

      <PermissionsBody
        list={list}
        isEmpty={groups.length === 0}
        empty={
          <PermissionsEmptyState
            kind={emptyKind}
            query={query}
            onClearSearch={() => setQuery('')}
          />
        }
      >
        <PermissionsTable
          groups={groups}
          all={list.permissions}
          showsRoles={list.showsRoles}
          usedBy={list.usedBy}
          // While searching, every group with a match is open.
          collapsed={searching ? NOTHING_COLLAPSED : collapsed}
          onToggleGroup={toggleGroup}
          handlers={handlers}
        />
      </PermissionsBody>

      <PermissionEditorSheet
        permission={opened}
        all={list.permissions}
        roles={opened && list.showsRoles ? (list.usedBy.get(opened.id) ?? []) : null}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}

interface PermissionsBodyProps {
  list: ReturnType<typeof usePermissionsList>;
  isEmpty: boolean;
  empty: React.ReactNode;
  children: React.ReactNode;
}

/** The list, or what stands for it: a problem with nothing read, the skeleton, the empty state. */
function PermissionsBody({ list, isEmpty, empty, children }: PermissionsBodyProps) {
  if (list.problem && !list.hasRowsReadBefore) {
    return (
      <ProblemState problem={list.problem} what="list of permissions" onRetry={list.refresh} />
    );
  }
  if (list.isLoading) return <PermissionsListSkeleton />;
  return <>{isEmpty ? empty : children}</>;
}
