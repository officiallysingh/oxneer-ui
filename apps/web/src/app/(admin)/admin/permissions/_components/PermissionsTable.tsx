'use client';

import { ChevronDown, ChevronRight, Pencil } from 'lucide-react';
import type { Permission, Role } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';

import { Pill } from '@/components/common/admin/Pill';
import Tip from '@/components/common/admin/Tip';

import { usePermissionActionStates } from '../_hooks/usePermissionActionStates';
import { isOffered } from '../_lib/permission-actions';
import { impliedBy, type PermissionGroup } from '../_lib/permission-usage';
import { PermissionActionsMenu, type PermissionRowHandlers } from './PermissionActionsMenu';
import { RoleLinkBadge } from './RoleLinkBadge';

/** From `md` up a row is a line of the table; below it the same cells stand under each other. */
const GRID_WITH_ROLES = 'md:grid md:grid-cols-[2.4fr_2.6fr_2.2fr_84px] md:items-center md:gap-6';
const GRID_WITHOUT_ROLES = 'md:grid md:grid-cols-[2.4fr_3.4fr_84px] md:items-center md:gap-6';

interface PermissionsTableProps {
  groups: PermissionGroup[];
  /** Every permission there is: what one brings along is named by its label. */
  all: readonly Permission[];
  /** Whether the roles a permission is part of are shown: only to who may read roles. */
  showsRoles: boolean;
  usedBy: ReadonlyMap<string, Role[]>;
  /** Keys of collapsed groups. */
  collapsed: ReadonlySet<string>;
  onToggleGroup: (key: string) => void;
  handlers: PermissionRowHandlers;
}

/** Permissions grouped by resource, each group collapsible. */
export function PermissionsTable({
  groups,
  all,
  showsRoles,
  usedBy,
  collapsed,
  onToggleGroup,
  handlers,
}: PermissionsTableProps) {
  const grid = showsRoles ? GRID_WITH_ROLES : GRID_WITHOUT_ROLES;

  return (
    <div
      role="table"
      aria-label="Permissions"
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      <div
        role="row"
        className={cn(
          grid,
          'hidden h-11 border-b border-border bg-muted/50 px-5 text-[13px] font-medium text-muted-foreground',
        )}
      >
        <div role="columnheader">Permission</div>
        <div role="columnheader">Description</div>
        {showsRoles && <div role="columnheader">Used by roles</div>}
        <div role="columnheader" className="text-right">
          Actions
        </div>
      </div>

      {groups.map((group) => {
        const open = !collapsed.has(group.key);
        const Chevron = open ? ChevronDown : ChevronRight;
        return (
          <div key={group.key} role="rowgroup" aria-label={`${group.label} permissions`}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => onToggleGroup(group.key)}
              className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-0.5 border-b border-border bg-muted/35 px-4 py-3 text-left hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:px-5"
            >
              <Chevron className="h-4 w-4 shrink-0" aria-hidden />
              <span className="font-semibold">{group.label}</span>
              {group.key && (
                <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                  {group.key}
                </span>
              )}
              <span className="flex-1" />
              <span className="text-[13px] tabular-nums text-muted-foreground">
                {group.permissions.length}{' '}
                {group.permissions.length === 1 ? 'permission' : 'permissions'}
              </span>
            </button>
            {open &&
              group.permissions.map((permission) => (
                <PermissionRow
                  key={permission.id}
                  grid={grid}
                  permission={permission}
                  implied={impliedBy(permission, all)}
                  roles={showsRoles ? (usedBy.get(permission.id) ?? []) : null}
                  handlers={handlers}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}

interface PermissionRowProps {
  grid: string;
  permission: Permission;
  implied: Pick<Permission, 'name' | 'label'>[];
  /** The roles that include the permission, or null when they are not shown. */
  roles: Role[] | null;
  handlers: PermissionRowHandlers;
}

function PermissionRow({ grid, permission, implied, roles, handlers }: PermissionRowProps) {
  const states = usePermissionActionStates(permission);

  return (
    <div
      role="row"
      className={cn(
        grid,
        'relative flex min-h-14 flex-col gap-1.5 border-b border-border py-3 pl-4 pr-14 last:border-b-0 md:px-5 md:py-2',
      )}
    >
      <div role="cell" className="min-w-0 md:pl-[26px]">
        <button
          type="button"
          onClick={() => handlers.onOpen(permission)}
          className="rounded-sm text-left font-semibold text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          {permission.label}
        </button>
        <div className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
          {permission.name}
        </div>
        {implied.length > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Includes:</span>{' '}
            {implied.map((brought) => brought.label).join(', ')}
          </p>
        )}
      </div>
      <div role="cell" className="text-[13.5px] text-muted-foreground">
        {permission.description || '—'}
      </div>
      {roles && (
        <div role="cell" className="flex flex-wrap items-center gap-1">
          {roles.length > 0 ? (
            roles.map((role) => <RoleLinkBadge key={role.id} role={role} />)
          ) : (
            <Tip label="Only usable by giving it to a user directly">
              <span>
                <Pill tone="warning">Not in any role</Pill>
              </span>
            </Tip>
          )}
        </div>
      )}
      <div
        role="cell"
        className="absolute right-1.5 top-1.5 flex justify-end gap-0.5 md:static md:right-auto md:top-auto"
      >
        {isOffered(states, 'edit') && (
          <Tip label="Edit permission">
            <Button
              variant="ghost"
              size="icon"
              className="hidden h-9 w-9 text-muted-foreground hover:text-foreground md:inline-flex"
              onClick={() => handlers.onOpen(permission)}
              aria-label={`Edit ${permission.label}`}
            >
              <Pencil />
            </Button>
          </Tip>
        )}
        <PermissionActionsMenu permission={permission} handlers={handlers} />
      </div>
    </div>
  );
}
