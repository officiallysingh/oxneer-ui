'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { Role } from '@oxneer/api';
import { Badge } from '@oxneer/ui';

import { resourcesCovered, type PermissionGroups } from '@/lib/access/permission-matrix';

import type { RoleRowHandlers } from './RoleActionsMenu';
import { RoleRowActions } from './RoleRowActions';

const MAX_RESOURCES = 3;

/** Permission count plus the resources the role covers, e.g. "18  Users  Roles  +2". */
export function CanManage({ role, groups }: { role: Role; groups: PermissionGroups }) {
  const permissions = role.permissions ?? [];
  const resources = resourcesCovered(
    permissions.map((permission) => permission.id),
    groups,
  );
  if (permissions.length === 0) {
    return <span className="text-muted-foreground">No permissions</span>;
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="min-w-[22px] text-right font-semibold tabular-nums text-foreground">
        {permissions.length}
      </span>
      <span className="flex min-w-0 flex-wrap gap-1">
        {resources.slice(0, MAX_RESOURCES).map((resource) => (
          <Badge key={resource} variant="secondary" className="font-medium">
            {resource}
          </Badge>
        ))}
        {resources.length > MAX_RESOURCES && (
          <Badge variant="secondary" className="font-medium text-muted-foreground">
            +{resources.length - MAX_RESOURCES}
          </Badge>
        )}
      </span>
    </div>
  );
}

export function buildRoleColumns(
  handlers: RoleRowHandlers,
  groups: PermissionGroups,
): ColumnDef<Role>[] {
  return [
    {
      id: 'role',
      accessorKey: 'label',
      header: 'Role',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="font-semibold text-foreground">{row.original.label}</div>
          <div className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
            {row.original.name}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'description',
      header: 'Description',
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-[13.5px] leading-snug text-muted-foreground">
          {row.original.description || '—'}
        </span>
      ),
    },
    {
      id: 'permissions',
      header: 'Can manage',
      enableSorting: false,
      cell: ({ row }) => <CanManage role={row.original} groups={groups} />,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => <RoleRowActions role={row.original} handlers={handlers} />,
    },
  ];
}
