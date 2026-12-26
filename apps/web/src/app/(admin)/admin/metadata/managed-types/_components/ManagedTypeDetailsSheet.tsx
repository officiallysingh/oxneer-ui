'use client';

import { useState } from 'react';
import type { ManagedType } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import {
  DefinitionSections,
  SheetSection,
  TemplateSheet,
  TemplateSheetBody,
  TemplateSheetFooter,
  TemplateSheetHeader,
} from '../../_components/list/TemplateSheet';
import { isOffered } from '../../_lib/actions';
import { managedTypeQueries } from '../_hooks/managedTypeQueries';
import { useManagedTypeActionStates } from '../_hooks/useManagedTypeActionStates';
import { KINDS, managedTypeHref, revisionLabel } from '../_lib/kinds';
import { FieldsSkeleton, RevisionFields } from './revisions/RevisionFields';
import { RevisionsList } from './revisions/RevisionsList';

interface ManagedTypeDetailsSheetProps {
  /** The row that was opened. Null when the sheet is closed. */
  type: ManagedType | null;
  onClose: () => void;
  onDelete: (type: ManagedType) => void;
}

/** A catalogue or a form, read-only: what it is, its fields by revision, and the form they make. */
export function ManagedTypeDetailsSheet({ type, onClose, onDelete }: ManagedTypeDetailsSheetProps) {
  return (
    <TemplateSheet open={type !== null} onClose={onClose}>
      {type && <ManagedTypeDetails key={type.id} row={type} onDelete={onDelete} />}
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
  // An earlier revision the person asked for. Null shows the latest, also once a newer one is made.
  const [earlier, setEarlier] = useState<number | null>(null);
  const shown = earlier ?? type.latestRevision;

  return (
    <>
      <TemplateSheetHeader name={type.name} description={type.description} tags={type.tags}>
        <p className="text-[13px] text-muted-foreground">
          {revisionLabel(type.latestRevision)} is the latest. {capitalised(words.takenBy)} keeps the
          revision it was saved with.
        </p>
      </TemplateSheetHeader>
      <TemplateSheetBody>
        {earlier !== null && earlier !== type.latestRevision && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-[13px] text-foreground"
          >
            Showing the fields of {revisionLabel(earlier).toLowerCase()}, an earlier one.
            <Button variant="outline" size="sm" onClick={() => setEarlier(null)}>
              Show the latest
            </Button>
          </div>
        )}
        {shown !== type.latestRevision ? (
          <RevisionFields typeId={type.id} revision={shown} />
        ) : read.data ? (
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
        <SheetSection title="Revisions">
          <RevisionsList
            typeId={type.id}
            latest={type.latestRevision}
            shown={shown}
            onShow={setEarlier}
          />
        </SheetSection>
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
