'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { Component } from '@oxneer/api';

import { NameCell, TagsCell } from '../../_components/list/TemplateCells';
import { ComponentRowActions, type ComponentRowHandlers } from './ComponentRowActions';
import { FieldsSummary } from './ComponentSummary';

export function buildComponentColumns(handlers: ComponentRowHandlers): ColumnDef<Component>[] {
  return [
    {
      id: 'component',
      accessorKey: 'name',
      header: 'Component',
      enableSorting: false,
      cell: ({ row }) => (
        <NameCell name={row.original.name} description={row.original.description} />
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
      cell: ({ row }) => <TagsCell tags={row.original.tags} />,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => <ComponentRowActions component={row.original} handlers={handlers} />,
    },
  ];
}
