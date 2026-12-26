'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { Component } from '@oxneer/api';

import { ComponentRowActions, type ComponentRowHandlers } from './ComponentRowActions';
import { ComponentTags, FieldsSummary } from './ComponentSummary';

export function buildComponentColumns(handlers: ComponentRowHandlers): ColumnDef<Component>[] {
  return [
    {
      id: 'component',
      accessorKey: 'name',
      header: 'Component',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="font-semibold text-foreground">{row.original.name}</div>
          {row.original.description && (
            <div className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
              {row.original.description}
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'fields',
      header: 'Fields',
      enableSorting: false,
      cell: ({ row }) => <FieldsSummary component={row.original} />,
    },
    {
      id: 'tags',
      header: 'Tags',
      enableSorting: false,
      cell: ({ row }) => <ComponentTags component={row.original} />,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => <ComponentRowActions component={row.original} handlers={handlers} />,
    },
  ];
}
