'use client';

import type { ManagedType } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import {
  DefinitionSections,
  TemplateSheet,
  TemplateSheetBody,
  TemplateSheetFooter,
  TemplateSheetHeader,
} from '../../_components/list/TemplateSheet';
import { isOffered } from '../../_lib/actions';
import { managedTypeQueries } from '../_hooks/managedTypeQueries';
import { useManagedTypeActionStates } from '../_hooks/useManagedTypeActionStates';
import { KINDS, managedTypeHref, revisionLabel } from '../_lib/kinds';

interface ManagedTypeDetailsSheetProps {
  /** The row that was opened. Null when the sheet is closed. */
  type: ManagedType | null;
  onClose: () => void;
  onDelete: (type: ManagedType) => void;
}

/** A catalogue or a form, read-only: what it is, the fields of its latest revision, and the form they make. */
export function ManagedTypeDetailsSheet({ type, onClose, onDelete }: ManagedTypeDetailsSheetProps) {
  return (
    <TemplateSheet open={type !== null} onClose={onClose}>
      {type && <ManagedTypeDetails row={type} onDelete={onDelete} />}
    </TemplateSheet>
  );
}

interface ManagedTypeDetailsProps {
  row: ManagedType;
  onDelete: (type: ManagedType) => void;
}

function ManagedTypeDetails({ row, onDelete }: ManagedTypeDetailsProps) {
  const { ofType } = useManagedTypeActionStates();
  // The list answers a type without its fields: they are read when the view opens.
  const read = useQuery(managedTypeQueries.detail(row.id));
  const type = read.data?.data ?? row;
  const words = KINDS[type.type];

  return (
    <>
      <TemplateSheetHeader name={type.name} description={type.description} tags={type.tags}>
        <p className="text-[13px] text-muted-foreground">
          {revisionLabel(type.latestRevision)}. {capitalised(words.takenBy)} keeps the revision it
          was saved with.
        </p>
      </TemplateSheetHeader>
      <TemplateSheetBody>
        {read.data ? (
          <DefinitionSections definitions={read.data.data.properties} />
        ) : read.isError ? (
          <ProblemState
            problem={read.error}
            what={`fields of this ${words.one}`}
            onRetry={() => void read.refetch()}
          />
        ) : (
          <FieldsSkeleton />
        )}
      </TemplateSheetBody>
      <TemplateSheetFooter
        editHref={isOffered(ofType, 'edit') ? managedTypeHref(type.type).edit(type.id) : undefined}
        onDelete={isOffered(ofType, 'delete') ? () => onDelete(row) : undefined}
      />
    </>
  );
}

function capitalised(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function FieldsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading fields" className="space-y-2.5">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}
