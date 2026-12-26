'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { ManagedType } from '@oxneer/api';

import { NameCell, TagsCell } from '../../_components/list/TemplateCells';
import { revisionLabel, type KindWords } from '../_lib/kinds';
import { ManagedTypeRowActions, type ManagedTypeRowHandlers } from './ManagedTypeRowActions';

/** The latest revision of a type: the one a new record takes. */
export function LatestRevision({ type }: { type: ManagedType }) {
  return (
    <span className="whitespace-nowrap text-[13.5px] tabular-nums text-muted-foreground">
      {revisionLabel(type.latestRevision)}
    </span>
  );
}

export function buildManagedTypeColumns(
  words: KindWords,
  handlers: ManagedTypeRowHandlers,
): ColumnDef<ManagedType>[] {
  return [
    {
      id: 'type',
      accessorKey: 'name',
      // "Catalogue", "Form".
      header: words.one.charAt(0).toUpperCase() + words.one.slice(1),
      enableSorting: false,
      cell: ({ row }) => (
        <NameCell name={row.original.name} description={row.original.description} />
      ),
    },
    {
      id: 'revision',
      header: 'Latest',
      enableSorting: false,
      cell: ({ row }) => <LatestRevision type={row.original} />,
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
      cell: ({ row }) => <ManagedTypeRowActions type={row.original} handlers={handlers} />,
    },
  ];
}
