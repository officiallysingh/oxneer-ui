'use client';

import { Button, Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { revisionsNewestFirst } from '@/app/(admin)/admin/auctions/_lib/wizard/form-types';
import { Pill } from '@/components/common/admin/Pill';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { DateTime } from '@/components/common/DateTime';

import { managedTypeQueries } from '../../_hooks/managedTypeQueries';
import { revisionLabel } from '../../_lib/kinds';
import { changesOf } from '../../_lib/revisions';

interface RevisionsListProps {
  typeId: string;
  /** The number of the latest revision: the one a new record takes. */
  latest: number;
  /** The revision whose fields are on the screen, where the list sits beside them. */
  shown?: number;
  /** Shows the fields of a revision. */
  onShow: (revision: number) => void;
}

/** The revisions of a type, the latest first: number, when, the note, and what each changed. */
export function RevisionsList({ typeId, latest, shown, onShow }: RevisionsListProps) {
  const read = useQuery(managedTypeQueries.revisions(typeId));

  if (read.isError) {
    return (
      <ProblemState problem={read.error} what="revisions" onRetry={() => void read.refetch()} />
    );
  }
  if (!read.data) {
    return (
      <div aria-busy="true" aria-label="Loading revisions" className="space-y-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  return (
    <ol aria-label="Revisions" className="divide-y divide-border rounded-lg border border-border">
      {revisionsNewestFirst(read.data).map((revision) => {
        const number = revision.revision ?? 1;
        return (
          <li key={number} className="flex items-start gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-medium text-foreground">{revisionLabel(number)}</span>
                {number === latest && <Pill tone="info">Latest</Pill>}
                <DateTime value={revision.createdAt} className="text-xs text-muted-foreground" />
              </div>
              <p className="break-words text-[13px] text-foreground">
                {revision.note ?? <span className="text-muted-foreground">No note</span>}
              </p>
              <p className="break-words text-[13px] text-muted-foreground">{changesOf(revision)}</p>
            </div>
            {number === shown ? (
              <span className="py-2 text-[13px] text-muted-foreground">Shown</span>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 md:min-h-9"
                aria-label={`View the fields of ${revisionLabel(number).toLowerCase()}`}
                onClick={() => onShow(number)}
              >
                View fields
              </Button>
            )}
          </li>
        );
      })}
    </ol>
  );
}
