'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { User } from '@oxneer/api';
import { Checkbox } from '@oxneer/ui';
import { UserAccessTags } from './UserAccessTags';
import type { UserRowHandlers } from './UserActionsMenu';
import { UserContact } from './UserContact';
import { UserIdentity } from './UserIdentity';
import { UserRowActions } from './UserRowActions';
import { UserStatusBadge } from './UserStatusBadge';

/**
 * The ids of the two columns the backend sorts by are the names of its sort properties
 * (see `_lib/users-list.ts`).
 */
export function buildUserColumns(handlers: UserRowHandlers): ColumnDef<User>[] {
  return [
    {
      id: 'select',
      size: 40,
      enableSorting: false,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() ? 'indeterminate' : false)
          }
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          aria-label="Select all on page"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(!!v)}
          aria-label={`Select ${row.original.username ?? row.original.emailId}`}
        />
      ),
    },
    {
      id: 'username',
      accessorFn: (u) => u.username,
      header: 'User',
      size: 240,
      enableSorting: true,
      cell: ({ row }) => <UserIdentity user={row.original} />,
    },
    {
      id: 'emailId',
      accessorFn: (u) => u.emailId,
      header: 'Contact',
      size: 280,
      enableSorting: true,
      cell: ({ row }) => <UserContact user={row.original} />,
    },
    {
      id: 'status',
      header: 'Status',
      size: 150,
      enableSorting: false,
      cell: ({ row }) => <UserStatusBadge user={row.original} />,
    },
    {
      id: 'access',
      header: 'Access',
      size: 220,
      enableSorting: false,
      cell: ({ row }) => <UserAccessTags user={row.original} />,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      size: 92,
      enableSorting: false,
      cell: ({ row }) => <UserRowActions user={row.original} handlers={handlers} />,
    },
  ];
}
